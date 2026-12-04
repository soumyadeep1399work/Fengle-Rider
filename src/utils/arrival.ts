import * as Location from 'expo-location';
import { ArrivalFix } from '../api/orders';

const FIX_TIMEOUT_MS = 8000;

/**
 * The phone's position for an arrival button, or null when it can't be had (permission refused, GPS off, no signal within a few
 * seconds). A null still lets the rider mark arrival: the server records it as a manual arrival (no GPS), which is the exception
 * the client asked for. Never throws.
 */
export async function getArrivalFix(): Promise<ArrivalFix | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    const granted = perm.granted || (await Location.requestForegroundPermissionsAsync()).granted;
    if (!granted) return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS)),
    ]);
    if (!pos) return null;
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy ?? null };
  } catch {
    return null;
  }
}
