import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import {
  acknowledgeDelivery, fetchMyDeliveries, markDelivered as apiMarkDelivered, markOnTheWay as apiMarkOnTheWay, markPickedUp as apiMarkPickedUp,
  markReachedCustomer as apiMarkReachedCustomer, markReachedRestaurant as apiMarkReachedRestaurant,
} from '../api/orders';
import { getArrivalFix } from '../utils/arrival';
import { setAvailability, updateLocation } from '../api/riders';
import { Delivery, RiderStatus } from '../types';
import { loadRate } from '../utils/earnings';
import { clearDeliveryNotifications } from '../utils/deliveryAlert';
import { subscribeDeliveryPush } from '../utils/push';
import { ACTIVE_STATUSES, TrackingState } from '../utils/tracking';
import { useDeliveryTracking } from './useDeliveryTracking';
import { useRiderProfile } from './RiderProfileContext';

// No push notifications yet (needs FCM + a real build), so a new assignment is
// found by polling while the app is open — same pattern as the Restaurant app.
const POLL_MS = 8000;
// Keeps last_known_lat/lng fresh while online: autoAssignRider only considers
// riders with a non-null last_known_lat/lng, so a stale ping means no new work.
const LOCATION_PING_MS = 60000;

interface DeliveryContextValue {
  loading: boolean;
  loadError: string | null;
  online: boolean;
  togglingOnline: boolean;
  locationError: string | null;
  toggleOnline: () => Promise<void>;
  activeDelivery: Delivery | null;
  historyDeliveries: Delivery[];
  /** A just-arrived assignment waiting for the full-screen alert to be dismissed. */
  newAssignment: Delivery | null;
  acknowledgeAssignment: () => void;
  /** Whether the full assignment detail screen is open (vs. collapsed to a Home card). */
  assignmentViewOpen: boolean;
  openAssignmentView: () => void;
  closeAssignmentView: () => void;
  /** Set right after a delivery is completed: what the server froze as this delivery's payout. */
  earnedNotice: { orderId: number; amount: number } | null;
  dismissEarnedNotice: () => void;
  /** Live location sharing for the delivery in hand ('off' when there is none). */
  tracking: TrackingState;
  /** Sharing was on, but nothing reached the server for a while (usually the phone's battery saver). */
  trackingInterrupted: boolean;
  /** Show the explanation the rider accepts before location sharing is first used. */
  consentVisible: boolean;
  acceptTracking: () => Promise<void>;
  dismissConsent: () => void;
  /** The tap on the "location sharing" warning: asks again, opens settings or retries. */
  fixTracking: () => Promise<void>;
  refresh: () => Promise<void>;
  markPickedUp: (id: number) => Promise<void>;
  markOnTheWay: (id: number) => Promise<void>;
  /** Records arrival (GPS + time, or a manual arrival when GPS isn't available). */
  markReachedRestaurant: (id: number) => Promise<void>;
  markReachedCustomer: (id: number) => Promise<void>;
  markDelivered: (id: number, deliveryOtp: string, codAmountCollected?: number) => Promise<void>;
}

const DeliveryContext = createContext<DeliveryContextValue | undefined>(undefined);

export function DeliveryProvider({ children }: { children: React.ReactNode }) {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Start from what the server holds, not from "offline": the server decides who gets new deliveries (and the
  // push that comes with them), so the switch must never say Offline while the server still says active.
  const { profile } = useRiderProfile();
  const [online, setOnline] = useState(() => profile?.status === 'active');
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const inFlight = useRef(false);
  // True once the server has actually answered: an empty list before that doesn't mean "no delivery".
  const [loadedOk, setLoadedOk] = useState(false);

  const [alertedIds, setAlertedIds] = useState<Set<number>>(new Set());
  const [assignmentViewOpen, setAssignmentViewOpen] = useState(false);
  const [earnedNotice, setEarnedNotice] = useState<{ orderId: number; amount: number } | null>(null);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await fetchMyDeliveries();
      setDeliveries(next);
      setLoadedOk(true);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load deliveries.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    loadRate();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, POLL_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  // A new-delivery push while the app is open: re-read now so the full-screen alert appears immediately.
  useEffect(() => subscribeDeliveryPush(() => { refresh(); }), [refresh]);

  const activeDelivery = useMemo(
    () => deliveries.find((d) => ACTIVE_STATUSES.includes(d.status)) ?? null,
    [deliveries]
  );
  const historyDeliveries = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered' || d.status === 'cancelled'),
    [deliveries]
  );

  // A freshly-assigned delivery (status still 'accepted', not yet picked up) that
  // this session hasn't alerted for yet gets the full-screen takeover. One already
  // in progress when the app (re)opens (picked_up/on_the_way) resumes silently
  // straight into the assignment view instead of re-alerting.
  const newAssignment = activeDelivery && activeDelivery.status === 'accepted' && !alertedIds.has(activeDelivery.id) ? activeDelivery : null;

  useEffect(() => {
    if (!activeDelivery) return;
    if (activeDelivery.status !== 'accepted' && !alertedIds.has(activeDelivery.id)) {
      setAlertedIds((s) => new Set(s).add(activeDelivery.id));
      setAssignmentViewOpen(true);
    }
  }, [activeDelivery, alertedIds]);

  useEffect(() => {
    if (!activeDelivery) setAssignmentViewOpen(false);
  }, [activeDelivery]);

  const acknowledgeAssignment = useCallback(() => {
    if (!activeDelivery) return;
    setAlertedIds((s) => new Set(s).add(activeDelivery.id));
    setAssignmentViewOpen(true);
    // The rider reacted: silence the notification and stop the server's repeating reminders (best-effort; an older server has no such route).
    clearDeliveryNotifications();
    acknowledgeDelivery(activeDelivery.id).catch(() => {});
  }, [activeDelivery]);

  const {
    tracking, trackingRef, trackingInterrupted, consentNeeded, consentDismissed, acceptTracking, dismissConsent, fixTracking,
  } = useDeliveryTracking(activeDelivery?.id ?? null, loadedOk);
  // The explanation shows before the first use: when going online (calm, app on screen) or with a delivery in hand, but never
  // over the new-delivery alarm.
  const consentVisible = consentNeeded && !consentDismissed && !newAssignment && (online || !!activeDelivery);

  const pingLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Location permission is needed to receive nearby deliveries.');
        return false;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await updateLocation(pos.coords.latitude, pos.coords.longitude);
      setLocationError(null);
      return true;
    } catch {
      setLocationError('Could not get your location.');
      return false;
    }
  }, []);

  const toggleOnline = useCallback(async () => {
    setTogglingOnline(true);
    try {
      const next: RiderStatus = online ? 'inactive' : 'active';
      if (next === 'active') {
        const ok = await pingLocation();
        if (!ok) return;
      }
      await setAvailability(next);
      setOnline(next === 'active');
    } catch (e) {
      setLocationError(e instanceof Error ? e.message : 'Could not update your status.');
    } finally {
      setTogglingOnline(false);
    }
  }, [online, pingLocation]);

  useEffect(() => {
    if (!online) return;
    // Opened already online (the server kept the status): refresh the position straight away rather than after a minute.
    pingLocation();
    const id = setInterval(() => {
      // During a delivery the live sharing already sends the position every few seconds.
      const sharing = trackingRef.current === 'sharing' || trackingRef.current === 'imprecise';
      if (AppState.currentState === 'active' && !sharing) pingLocation();
    }, LOCATION_PING_MS);
    return () => clearInterval(id);
  }, [online, pingLocation, trackingRef]);

  // The rider only taps "Picked up": the order then moves to "on the way" by itself (the customer still sees both steps). If that second
  // call fails the order stays "picked up" and markReachedCustomer/markDelivered retry it, so a flaky signal can't strand the delivery.
  const markPickedUp = useCallback(
    async (id: number) => {
      await apiMarkPickedUp(id);
      try {
        await apiMarkOnTheWay(id);
      } catch {
        /* retried before delivery */
      }
      await refresh();
    },
    [refresh]
  );

  const markReachedRestaurant = useCallback(
    async (id: number) => {
      await apiMarkReachedRestaurant(id, await getArrivalFix());
      await refresh();
    },
    [refresh]
  );

  const markReachedCustomer = useCallback(
    async (id: number) => {
      await apiMarkReachedCustomer(id, await getArrivalFix());
      await refresh();
    },
    [refresh]
  );

  const markOnTheWay = useCallback(
    async (id: number) => {
      await apiMarkOnTheWay(id);
      await refresh();
    },
    [refresh]
  );

  const markDelivered = useCallback(
    async (id: number, deliveryOtp: string, codAmountCollected?: number) => {
      await apiMarkDelivered(id, deliveryOtp, codAmountCollected);
      setAssignmentViewOpen(false);
      // The server freezes this delivery's payout the moment it's delivered — read it back to tell the rider.
      try {
        const next = await fetchMyDeliveries();
        setDeliveries(next);
        const done = next.find((d) => d.id === id);
        if (done?.riderPayout != null) setEarnedNotice({ orderId: id, amount: done.riderPayout });
      } catch {
        await refresh();
      }
    },
    [refresh]
  );

  const value: DeliveryContextValue = {
    loading, loadError, online, togglingOnline, locationError, toggleOnline,
    activeDelivery, historyDeliveries, newAssignment, acknowledgeAssignment,
    assignmentViewOpen, openAssignmentView: () => setAssignmentViewOpen(true), closeAssignmentView: () => setAssignmentViewOpen(false),
    earnedNotice, dismissEarnedNotice: () => setEarnedNotice(null),
    tracking, trackingInterrupted, consentVisible, acceptTracking, dismissConsent, fixTracking,
    refresh, markPickedUp, markOnTheWay, markReachedRestaurant, markReachedCustomer, markDelivered,
  };

  return <DeliveryContext.Provider value={value}>{children}</DeliveryContext.Provider>;
}

export function useDelivery(): DeliveryContextValue {
  const ctx = useContext(DeliveryContext);
  if (!ctx) throw new Error('useDelivery must be used within a DeliveryProvider');
  return ctx;
}
