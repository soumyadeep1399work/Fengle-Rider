import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// A NEW channel id (not "orders"): Android freezes a channel's sound and importance after it is first created, so the
// loud alarm can't be added to the old one on phones that already have the app. The backend sends new-delivery pushes
// (and their reminders) to this channel; older builds without it fall back to "orders".
export const DELIVERY_ALERT_CHANNEL_ID = 'new-deliveries';
export const DELIVERY_ALERT_SOUND = 'new_delivery.wav'; // assets/sounds, copied into the app by the expo-notifications plugin

/** Creates the loud-alarm channel: highest importance, alarm audio stream, a siren and a strong buzz, visible on the lock screen. */
export async function setupDeliveryAlertChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(DELIVERY_ALERT_CHANNEL_ID, {
    name: 'New deliveries (loud alarm)',
    description: 'A loud alarm that repeats until you respond to a new delivery.',
    importance: Notifications.AndroidImportance.MAX,
    sound: DELIVERY_ALERT_SOUND,
    // The alarm stream keeps sounding when the phone is on silent, which is why it is used instead of the notification stream.
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    },
    vibrationPattern: [0, 800, 400, 800, 400, 800],
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true, // only takes effect if the rider allows Do Not Disturb access; harmless otherwise
    showBadge: true,
  });
}

/** Clears the delivery notifications from the shade (and so ends any alert still playing). */
export function clearDeliveryNotifications(): void {
  Notifications.dismissAllNotificationsAsync().catch(() => {});
}

// ---- In-app alarm: loops the siren while the full-screen "new delivery" alert is on screen --------------------------------
// The push covers a closed or backgrounded app; this covers the app being open (where the rider may still not be looking at the
// phone), and keeps sounding even if the push never arrived. It stops the moment the rider reacts.

let player: AudioPlayer | null = null;

export async function startDeliveryAlarm(): Promise<void> {
  try {
    if (player) return;
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
    const p = createAudioPlayer(require('../../assets/sounds/new_delivery.wav'));
    p.loop = true;
    p.volume = 1;
    player = p;
    p.play();
  } catch (e) {
    // Sound is best-effort: vibration and the screen still work.
    console.warn('Delivery alarm failed to start', e);
    player = null;
  }
}

export function stopDeliveryAlarm(): void {
  const p = player;
  player = null;
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    /* already released */
  }
}

export type AlertReadiness = { ready: true } | { ready: false; reason: 'permission' | 'muted' };

/**
 * Whether a new delivery can actually make noise on this phone: notifications allowed, and the rider hasn't turned the
 * delivery channel down or silent in system settings (which Android lets them do, and the app can't undo).
 */
export async function checkAlertReadiness(): Promise<AlertReadiness> {
  if (Platform.OS !== 'android') return { ready: true };
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return { ready: false, reason: 'permission' };
  const channel = await Notifications.getNotificationChannelAsync(DELIVERY_ALERT_CHANNEL_ID);
  if (!channel) return { ready: true }; // not created yet (Expo Go / first launch before registration): nothing to warn about
  const loud = channel.importance >= Notifications.AndroidImportance.HIGH && channel.sound !== null;
  return loud ? { ready: true } : { ready: false, reason: 'muted' };
}
