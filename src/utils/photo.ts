import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const SELFIE_MAX_WIDTH = 900;
const SELFIE_JPEG_QUALITY = 0.75;

/** Shrinks a camera photo (often 12 MP+) to a small JPEG so it uploads quickly on a weak connection. */
async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > SELFIE_MAX_WIDTH) context.resize({ width: SELFIE_MAX_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: SELFIE_JPEG_QUALITY });
  return saved.uri;
}

/**
 * Camera only — no gallery option. This is the rider's identity-verification
 * photo for the in-app agreement, so it must be taken live, not chosen from
 * an existing file. `cameraType: front` only sets the camera the shutter
 * opens on — most camera UIs let the person flip to the back camera, so this
 * is a nudge, not a hard guarantee; the real check is a human (admin)
 * reviewing the photo later. Returns a resized JPEG's local URI, or null if
 * the person backed out of the camera.
 *
 * No crop step (`allowsEditing`): it opens a second screen that needs extra memory, and on
 * low-RAM phones Android can then close the app, losing the photo (see recoverPendingSelfie).
 */
export async function takeSelfie(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Camera access is off. Allow it in your phone settings to take the verification photo.');

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    cameraType: ImagePicker.CameraType.front,
    quality: 0.7,
  });
  if (result.canceled || !result.assets?.length) return null;
  return shrink(result.assets[0]);
}

/**
 * Android may close the whole app while the camera is open (common on phones with little memory). When the
 * app starts again the photo that was just taken is waiting here. Returns it as a resized JPEG URI, or null
 * when there is nothing to recover (always the case on other platforms, or on a normal start).
 */
export async function recoverPendingSelfie(): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending || !('assets' in pending) || pending.canceled || !pending.assets?.length) return null;
    return await shrink(pending.assets[0]);
  } catch {
    return null;
  }
}

const ATTACHMENT_MAX_WIDTH = 1280;
const ATTACHMENT_JPEG_QUALITY = 0.7;

/**
 * Screenshots / photos for a support complaint, chosen from the gallery. No crop (a screenshot must arrive whole) and a
 * resize to 1280px so each stays well under the server's size limit. Returns the local JPEG URIs (empty if cancelled).
 */
export async function pickAttachments(limit: number): Promise<string[]> {
  if (limit <= 0) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
    exif: false,
  });
  if (result.canceled || !result.assets?.length) return [];

  const out: string[] = [];
  for (const asset of result.assets.slice(0, limit)) {
    const context = ImageManipulator.manipulate(asset.uri);
    if (asset.width > ATTACHMENT_MAX_WIDTH) context.resize({ width: ATTACHMENT_MAX_WIDTH });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: ATTACHMENT_JPEG_QUALITY });
    out.push(saved.uri);
  }
  return out;
}
