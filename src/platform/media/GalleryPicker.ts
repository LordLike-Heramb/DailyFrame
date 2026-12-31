import * as ImagePicker from 'expo-image-picker';

export interface PickedGalleryPhoto {
  readonly uri: string;
  readonly extension: string;
  readonly mimeType: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly capturedAtUtc: string | null;
}

export type GalleryPickOutcome =
  | { readonly status: 'selected'; readonly photos: PickedGalleryPhoto[] }
  | { readonly status: 'cancelled' }
  | { readonly status: 'permission_denied' }
  | { readonly status: 'error'; readonly message: string };

const SUPPORTED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']);

export function parseExifCaptureTimestamp(
  exif: Record<string, unknown> | null | undefined,
): string | null {
  if (!exif) return null;
  const raw = exif.DateTimeOriginal ?? exif.DateTimeDigitized ?? exif.DateTime;
  if (typeof raw !== 'string') return null;

  // Standard EXIF format: "YYYY:MM:DD HH:MM:SS"
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw.trim());
  if (!match) return null;

  const isoCandidate = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function inferExtension(uri: string, mimeType?: string | null): string {
  const fromUri = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  if (fromUri && SUPPORTED_EXTENSIONS.has(fromUri)) {
    return fromUri;
  }
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/heic') return 'heic';
  return 'jpg';
}

export async function pickGalleryPhotos(options: {
  allowsMultipleSelection: boolean;
}): Promise<GalleryPickOutcome> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { status: 'permission_denied' };
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: options.allowsMultipleSelection,
      exif: true,
      quality: 1,
    });

    if (result.canceled || result.assets.length === 0) {
      return { status: 'cancelled' };
    }

    const photos: PickedGalleryPhoto[] = result.assets.map((asset) => {
      const extension = inferExtension(asset.uri, asset.mimeType);
      return {
        uri: asset.uri,
        extension,
        mimeType: asset.mimeType ?? `image/${extension === 'jpg' ? 'jpeg' : extension}`,
        width: asset.width ?? null,
        height: asset.height ?? null,
        capturedAtUtc: parseExifCaptureTimestamp(asset.exif ?? null),
      };
    });

    return { status: 'selected', photos };
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Failed to open photo library',
    };
  }
}
