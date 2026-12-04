import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { ApiError } from '../api/client';
import { fetchActiveOrderStatuses } from '../api/orders';
import { sendLiveLocation } from '../api/riders';
import { getToken, loadStoredSession } from '../api/token';
import { haversineDistanceKm } from './geo';

/**
 * Live location during a delivery (Phase 2, owner decision 2026-11-30): from the moment an order is assigned until it is delivered,
 * cancelled, reassigned or the rider logs out, the phone sends its position so the customer can follow the rider on a map. It has to
 * keep going with the app in the background, a maps app in front and the screen locked, so it runs as an Android foreground service
 * (with its permanent notification). That needs only the normal "while using the app" location permission, but it can only be STARTED
 * while this app is on screen.
 *
 * This file must be imported from index.ts: the background task has to be defined before anything else runs, including when Android
 * starts the app with no screen just to hand it a position.
 */

const TASK = 'fengle-delivery-location';
export const ACTIVE_STATUSES = ['accepted', 'picked_up', 'on_the_way'];

const FIX_INTERVAL_MS = 4000;
const MIN_SEND_GAP_MS = 3500;
const MIN_MOVE_M = 5;
/** A rider standing still still reports this often, so the customer's map doesn't look stuck. */
const HEARTBEAT_MS = 20000;
/** How often the background task asks the server whether there is still a delivery to share for. */
const ORDER_CHECK_MS = 60000;
/** If the server can't be asked for this long, stop anyway: no delivery runs this long. */
const MAX_UNCONFIRMED_MS = 6 * 60 * 60 * 1000;
/** A request that never answered (timers can stall in the background) stops blocking the next ones after this. */
const STUCK_AFTER_MS = 30000;

const CONSENT_KEY = 'fengle.tracking.consent';
const CONFIRMED_KEY = 'fengle.tracking.confirmedAt';

export type TrackingState =
  | 'off'
  | 'sharing'
  /** The rider hasn't accepted the in-app explanation yet. */
  | 'needs-consent'
  /** Location permission is refused. */
  | 'permission'
  /** Sharing, but the rider allowed only the approximate location. */
  | 'imprecise'
  | 'failed';

// When the request in flight started (0 = none).
let sendingSince = 0;
let checkingSince = 0;
let lastSentAt = 0;
let lastPoint: { lat: number; lng: number } | null = null;
let lastCheckAt = 0;

const busy = (since: number) => since > 0 && Date.now() - since < STUCK_AFTER_MS;

/** When a position last reached the server (0 = not in this run of the app). */
export function lastLocationSentAt(): number {
  return lastSentAt;
}

export async function hasTrackingConsent(): Promise<boolean> {
  return (await AsyncStorage.getItem(CONSENT_KEY)) === '1';
}

export async function saveTrackingConsent(): Promise<void> {
  await AsyncStorage.setItem(CONSENT_KEY, '1');
}

// Start and stop never overlap: a stop that arrives while a start is still running must win.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => {});
  return run;
}

async function isRunning(): Promise<boolean> {
  try {
    return await Location.hasStartedLocationUpdatesAsync(TASK);
  } catch {
    return false;
  }
}

/**
 * Starts sharing, or makes sure it is still running (safe to call again: after Android restarts the app, calling it brings the
 * notification and the service back). Never asks for a permission by itself.
 */
export function startTracking(): Promise<TrackingState> {
  return inOrder(async () => {
    try {
      if (!(await hasTrackingConsent())) return 'needs-consent';
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) return 'permission';
      const state: TrackingState = permission.android?.accuracy === 'coarse' ? 'imprecise' : 'sharing';
      // Android refuses to start the service from the background; whatever is already running carries on.
      if (AppState.currentState !== 'active') return (await isRunning()) ? state : 'failed';
      await Location.startLocationUpdatesAsync(TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: FIX_INTERVAL_MS,
        distanceInterval: 0,
        foregroundService: {
          notificationTitle: 'Delivery in progress',
          notificationBody: 'Sharing your location until this order is delivered.',
          notificationColor: '#4B18A6',
          killServiceOnDestroy: false,
        },
      });
      await AsyncStorage.setItem(CONFIRMED_KEY, String(Date.now()));
      return state;
    } catch (e) {
      console.warn('Could not start location sharing', e);
      return 'failed';
    }
  });
}

export function stopTracking(): Promise<void> {
  return inOrder(async () => {
    lastSentAt = 0;
    lastPoint = null;
    lastCheckAt = 0;
    try {
      if (await isRunning()) await Location.stopLocationUpdatesAsync(TASK);
    } catch (e) {
      console.warn('Could not stop location sharing', e);
    }
  });
}

async function hasSession(): Promise<boolean> {
  // With no screen (Android started the app only for this task) the token isn't in memory yet.
  return !!getToken() || !!(await loadStoredSession());
}

/** True once the delivery is over. While the app is in the background nothing else is watching for that. */
async function deliveryIsOver(): Promise<boolean> {
  try {
    const statuses = await fetchActiveOrderStatuses();
    if (!statuses.some((s) => ACTIVE_STATUSES.includes(s))) return true;
    await AsyncStorage.setItem(CONFIRMED_KEY, String(Date.now()));
    return false;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return true;
    const confirmedAt = Number(await AsyncStorage.getItem(CONFIRMED_KEY));
    return confirmedAt > 0 && Date.now() - confirmedAt > MAX_UNCONFIRMED_MS;
  }
}

async function handleFix(fix: Location.LocationObject): Promise<void> {
  if (!(await hasSession())) {
    await stopTracking();
    return;
  }

  if (!busy(checkingSince) && Date.now() - lastCheckAt >= ORDER_CHECK_MS) {
    checkingSince = lastCheckAt = Date.now();
    try {
      if (await deliveryIsOver()) {
        await stopTracking();
        return;
      }
    } finally {
      checkingSince = 0;
    }
  }

  // Only ever the newest position: one request at a time, and nothing is queued for later.
  if (busy(sendingSince)) return;
  const { latitude: lat, longitude: lng, heading, speed, accuracy } = fix.coords;
  const since = Date.now() - lastSentAt;
  const movedM = lastPoint ? haversineDistanceKm(lastPoint.lat, lastPoint.lng, lat, lng) * 1000 : Infinity;
  if (since < MIN_SEND_GAP_MS || (movedM < MIN_MOVE_M && since < HEARTBEAT_MS)) return;

  sendingSince = Date.now();
  try {
    // A standing phone reports a meaningless direction, so it is only sent while moving.
    const moving = speed != null && speed >= 1;
    await sendLiveLocation({
      lat,
      lng,
      heading: moving && heading != null && heading >= 0 && heading <= 360 ? heading : null,
      speed: speed != null && speed >= 0 ? speed : null,
      accuracy: accuracy ?? null,
      recordedAt: new Date(fix.timestamp).toISOString(),
    });
    lastSentAt = Date.now();
    lastPoint = { lat, lng };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) await stopTracking();
    // Anything else (no signal, server busy): the next position tries again.
  } finally {
    sendingSince = 0;
  }
}

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error) return;
  const newest = data?.locations?.reduce<Location.LocationObject | null>((best, l) => (!best || l.timestamp > best.timestamp ? l : best), null);
  if (newest) await handleFix(newest);
});
