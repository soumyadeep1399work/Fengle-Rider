import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import * as Location from 'expo-location';
import {
  hasTrackingConsent, lastLocationSentAt, saveTrackingConsent, startTracking, stopTracking, TrackingState,
} from '../utils/tracking';

/** Longer than this with nothing sent, while sharing was meant to be on, means something stopped it. */
const INTERRUPTED_AFTER_MS = 2 * 60 * 1000;

/**
 * Keeps location sharing matched to the delivery in hand: on while there is one (checked again every time the app comes to the
 * front, because Android only lets it start then), off once the server says there is none.
 */
export function useDeliveryTracking(activeId: number | null, loadedOk: boolean) {
  const [tracking, setTracking] = useState<TrackingState>('off');
  const [trackingInterrupted, setInterrupted] = useState(false);
  // null while it is still being read from the phone.
  const [consent, setConsent] = useState<boolean | null>(null);
  const [consentDismissed, setConsentDismissed] = useState(false);
  const trackingRef = useRef<TrackingState>('off');
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const apply = useCallback((next: TrackingState) => {
    trackingRef.current = next;
    setTracking(next);
  }, []);

  const sync = useCallback(async () => {
    const id = activeRef.current;
    if (id == null) return;
    const next = await startTracking();
    // The delivery may have ended while this was starting.
    if (activeRef.current == null) await stopTracking();
    else apply(next);
  }, [apply]);

  useEffect(() => {
    hasTrackingConsent().then(setConsent, () => setConsent(false));
  }, []);

  useEffect(() => {
    if (activeId != null) {
      // A new delivery asks again if the rider said "not now" earlier.
      setConsentDismissed(false);
      sync();
    } else if (loadedOk) {
      setInterrupted(false);
      apply('off');
      stopTracking();
    }
  }, [activeId, loadedOk, sync, apply]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || activeRef.current == null) return;
      const last = lastLocationSentAt();
      if (last > 0 && Date.now() - last > INTERRUPTED_AFTER_MS) setInterrupted(true);
      sync();
    });
    return () => sub.remove();
  }, [sync]);

  const askPermissionAndStart = useCallback(async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (activeRef.current != null) await sync();
    return permission;
  }, [sync]);

  const acceptTracking = useCallback(async () => {
    await saveTrackingConsent();
    setConsent(true);
    await askPermissionAndStart();
  }, [askPermissionAndStart]);

  const dismissConsent = useCallback(() => setConsentDismissed(true), []);

  const fixTracking = useCallback(async () => {
    if (trackingInterrupted) {
      setInterrupted(false);
      await Linking.openSettings().catch(() => {});
      return;
    }
    if (trackingRef.current === 'needs-consent') {
      setConsentDismissed(false);
      return;
    }
    if (trackingRef.current === 'permission' || trackingRef.current === 'imprecise') {
      const permission = await askPermissionAndStart();
      // Android no longer shows the question once refused for good: only the settings screen can change it.
      if (!permission.granted || permission.android?.accuracy === 'coarse') await Linking.openSettings().catch(() => {});
      return;
    }
    await sync();
  }, [trackingInterrupted, askPermissionAndStart, sync]);

  return {
    tracking, trackingRef, trackingInterrupted, consentNeeded: consent === false, consentDismissed, acceptTracking, dismissConsent, fixTracking,
  };
}
