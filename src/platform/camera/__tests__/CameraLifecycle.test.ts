import { resolveCameraLifecycleStatus, toggleCameraPosition } from '../CameraProvider';

describe('CameraLifecycle', () => {
  it('returns ready only when focused, app active, permitted, and device available', () => {
    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: true,
        hasPermission: true,
        canRequestPermission: false,
        hasDevice: true,
        error: null,
      }),
    ).toBe('ready');
  });

  it('returns inactive when app is backgrounded or screen is unfocused', () => {
    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: false,
        hasPermission: true,
        canRequestPermission: false,
        hasDevice: true,
        error: null,
      }),
    ).toBe('inactive');

    expect(
      resolveCameraLifecycleStatus({
        isFocused: false,
        isAppActive: true,
        hasPermission: true,
        canRequestPermission: false,
        hasDevice: true,
        error: null,
      }),
    ).toBe('inactive');
  });

  it('returns permission-required or permission-denied appropriately', () => {
    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: true,
        hasPermission: false,
        canRequestPermission: true,
        hasDevice: true,
        error: null,
      }),
    ).toBe('permission-required');

    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: true,
        hasPermission: false,
        canRequestPermission: false,
        hasDevice: true,
        error: null,
      }),
    ).toBe('permission-denied');
  });

  it('returns unavailable when no camera device is present', () => {
    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: true,
        hasPermission: true,
        canRequestPermission: false,
        hasDevice: false,
        error: null,
      }),
    ).toBe('unavailable');
  });

  it('returns error when a session error is present', () => {
    expect(
      resolveCameraLifecycleStatus({
        isFocused: true,
        isAppActive: true,
        hasPermission: true,
        canRequestPermission: false,
        hasDevice: true,
        error: { code: 'session-failed', message: 'Camera failed', recoverable: true },
      }),
    ).toBe('error');
  });

  it('toggles between back and front camera positions', () => {
    expect(toggleCameraPosition('back')).toBe('front');
    expect(toggleCameraPosition('front')).toBe('back');
  });
});
