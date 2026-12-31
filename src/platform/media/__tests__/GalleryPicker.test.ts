import * as ImagePicker from 'expo-image-picker';

import { parseExifCaptureTimestamp, pickGalleryPhotos } from '../GalleryPicker';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

describe('GalleryPicker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('parses EXIF DateTimeOriginal and handles missing metadata gracefully', () => {
    expect(parseExifCaptureTimestamp({ DateTimeOriginal: '2026:06:15 09:30:00' })).toBe(
      '2026-06-15T09:30:00.000Z',
    );
    expect(parseExifCaptureTimestamp(null)).toBeNull();
    expect(parseExifCaptureTimestamp({})).toBeNull();
  });

  it('returns permission_denied when media library permission is rejected', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
    });

    const outcome = await pickGalleryPhotos({ allowsMultipleSelection: true });
    expect(outcome).toEqual({ status: 'permission_denied' });
  });

  it('returns cancelled when user dismisses picker', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: [],
    });

    const outcome = await pickGalleryPhotos({ allowsMultipleSelection: false });
    expect(outcome).toEqual({ status: 'cancelled' });
  });
});
