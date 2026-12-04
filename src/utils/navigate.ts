import { Alert, Linking } from 'react-native';

/**
 * CLAUDE.md: no in-app map/turn-by-turn: a "Navigate" button hands the destination to a maps app. The exact lat/lng is used
 * whenever there is one (so a landmark or an oddly written address can't send the rider elsewhere); the address text is only a
 * fallback for a destination with no coordinates.
 *
 * Order tried, so the rider is never left with nothing happening:
 *  1. Google Maps directions link (opens the Google Maps app with the destination set, or the browser version if it isn't installed);
 *  2. a generic `geo:` link, which Android answers with whichever maps/navigation app the phone has;
 *  3. a message showing the address (and coordinates), so it can still be read out or typed into any app.
 */
export async function openMapsDirections(opts: { lat?: number | null; lng?: number | null; address?: string | null; label?: string | null }): Promise<void> {
  const hasPoint = opts.lat != null && opts.lng != null;
  const destination = hasPoint ? `${opts.lat},${opts.lng}` : opts.address ? opts.address : null;
  if (!destination) return;

  const attempts = [`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=two-wheeler`];
  attempts.push(hasPoint ? `geo:${opts.lat},${opts.lng}?q=${opts.lat},${opts.lng}` : `geo:0,0?q=${encodeURIComponent(opts.address as string)}`);

  for (const url of attempts) {
    try {
      await Linking.openURL(url);
      return;
    } catch {
      /* try the next one */
    }
  }

  const lines = [opts.address, hasPoint ? `Location: ${opts.lat}, ${opts.lng}` : null].filter(Boolean).join('\n');
  Alert.alert(opts.label ? `${opts.label}: no map app found` : 'No map app found', lines || 'The address isn’t available.');
}
