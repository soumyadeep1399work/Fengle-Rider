import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors, fonts } from '../theme';
import { RiderPosition } from '../utils/useRiderPosition';

/**
 * Whether this build carries a Google Maps key. Without one the native map can't draw (on Android it can even crash), so the Home
 * screen leaves the map out instead. The key goes in riderapp/.env.local and is written into the app when it is built.
 */
export const mapsAvailable = !!process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

// Shops and restaurants are switched off so the map shows only streets, the rider and the stop.
const MAP_STYLE = [{ featureType: 'poi.business', stylers: [{ visibility: 'off' }] }];

export interface MapStop {
  lat: number;
  lng: number;
  /** Shown when the pin is tapped: "Pick up" or "Deliver". */
  title: string;
}

const latLng = (p: { lat: number; lng: number }) => ({ latitude: p.lat, longitude: p.lng });

/** The live map on Home: the rider's own position, plus the stop they are heading to while a delivery is in hand. */
export default function HomeMap({ rider, stop }: { rider: RiderPosition; stop: MapStop | null }) {
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  // The camera follows until the rider moves the map themselves; the button brings it back.
  const [following, setFollowing] = useState(true);
  const riderLat = rider.lat;
  const riderLng = rider.lng;
  const stopLat = stop?.lat;
  const stopLng = stop?.lng;

  const frame = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (stopLat != null && stopLng != null) {
      map.fitToCoordinates(
        [{ latitude: riderLat, longitude: riderLng }, { latitude: stopLat, longitude: stopLng }],
        { edgePadding: { top: 50, right: 50, bottom: 50, left: 50 }, animated: true }
      );
    } else {
      map.animateCamera({ center: { latitude: riderLat, longitude: riderLng }, zoom: 15 }, { duration: 400 });
    }
  }, [riderLat, riderLng, stopLat, stopLng]);

  useEffect(() => {
    if (ready && following) frame();
  }, [ready, following, frame]);

  return (
    <View style={styles.wrap}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        customMapStyle={MAP_STYLE}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        showsCompass={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onMapReady={() => setReady(true)}
        onPanDrag={() => setFollowing(false)}
        initialRegion={{ latitude: riderLat, longitude: riderLng, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
      >
        {stop && <Marker coordinate={latLng(stop)} title={stop.title} pinColor={colors.primaryMid} />}
      </MapView>
      {!following && (
        <Pressable onPress={() => setFollowing(true)} style={styles.recenter} accessibilityRole="button" accessibilityLabel="Centre the map on me">
          <Text style={styles.recenterText}>Re-centre</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 210, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  map: { flex: 1 },
  recenter: { position: 'absolute', right: 10, bottom: 10, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: colors.white, justifyContent: 'center', elevation: 3 },
  recenterText: { fontFamily: fonts.bodyExtraBold, fontSize: 12, color: colors.primaryMid },
});
