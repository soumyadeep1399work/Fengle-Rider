import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export interface RiderPosition {
  lat: number;
  lng: number;
}

/**
 * The phone's live position while the calling screen is open, or null until a fix arrives or when location isn't allowed.
 * It never asks for permission (the app already does that when going online): without it the result simply stays null.
 */
export function useRiderPosition(enabled = true): RiderPosition | null {
  const [position, setPosition] = useState<RiderPosition | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted || cancelled) return;
        const last = await Location.getLastKnownPositionAsync();
        if (last && !cancelled) setPosition({ lat: last.coords.latitude, lng: last.coords.longitude });
        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 15, timeInterval: 5000 },
          (pos) => setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        );
        if (cancelled) subscription.remove();
      } catch {
        // No position: the screens simply leave out what depends on it.
      }
    })();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [enabled]);

  return position;
}
