import { AppState, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { apiFetch } from '../api/client';
import { setupDeliveryAlertChannel } from './deliveryAlert';

// Must match the channelId the backend puts on every push (Android 8+ routes
// notifications by channel; an unknown channel falls back to a silent default).
export const ORDERS_CHANNEL_ID = 'orders';

// New-delivery pushes (and their reminders) carry data.type "new_delivery" / "new_delivery_reminder".
function isDeliveryPush(n: Notifications.Notification): boolean {
  const type = n.request.content.data?.type;
  return typeof type === 'string' && type.startsWith('new_delivery');
}

// Show pushes as a banner with sound even while the app is open, except a new-delivery push while the app is in front: the
// full-screen alert already sounds its own looping siren there, and a second sound on top would just be noise.
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const quiet = isDeliveryPush(n) && AppState.currentState === 'active';
    return {
      shouldShowBanner: !quiet,
      shouldShowList: !quiet,
      shouldPlaySound: !quiet,
      shouldSetBadge: false,
    };
  },
});

// A new-delivery push arriving while the app is open means a delivery was just assigned: let the delivery list re-read right
// away instead of waiting for the next poll, so the alert comes up at once.
const deliveryPushListeners = new Set<() => void>();
export function subscribeDeliveryPush(cb: () => void): () => void {
  deliveryPushListeners.add(cb);
  return () => {
    deliveryPushListeners.delete(cb);
  };
}
Notifications.addNotificationReceivedListener((n) => {
  if (isDeliveryPush(n)) deliveryPushListeners.forEach((cb) => cb());
});

// The token this device registered with the backend, so logout can unregister it.
let registeredToken: string | null = null;

export function getRegisteredPushToken(): string | null {
  return registeredToken;
}

async function sendTokenToBackend(token: string) {
  await apiFetch('/notifications/register-device', { method: 'POST', body: { token, platform: 'android' } });
  registeredToken = token;
}

// Firebase can rotate a device's token while the app is running; keep the
// backend in step while someone is logged in (registeredToken is set).
Notifications.addPushTokenListener(({ data }) => {
  if (registeredToken && typeof data === 'string' && data !== registeredToken) {
    sendTokenToBackend(data).catch((e) => console.warn('Push token refresh failed', e));
  }
});

/**
 * Ask for notification permission, get this device's Firebase (FCM) token and
 * register it with the backend, which sends straight to FCM. Best-effort: never
 * throws, and quietly does nothing in Expo Go (no remote push since SDK 53), on
 * emulators, when the user declines permission, or on iOS (its native token is
 * an APNs token, which needs APNs set up in Firebase first — Phase 1.5).
 */
export async function registerForPushNotifications(): Promise<void> {
  try {
    if (Platform.OS !== 'android') return;
    if (!Device.isDevice || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;

    await Notifications.setNotificationChannelAsync(ORDERS_CHANNEL_ID, {
      name: 'Order updates',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });

    // The loud new-delivery alarm channel (siren, alarm stream, max importance). Created before asking permission so it exists either way.
    await setupDeliveryAlertChannel();

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (typeof token === 'string' && token) await sendTokenToBackend(token);
  } catch (e) {
    console.warn('Push registration failed', e);
  }
}

export function forgetPushToken() {
  registeredToken = null;
}
