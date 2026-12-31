import { createCameraPermissionState } from '../CameraPermissionHandler';

describe('CameraPermissionHandler', () => {
  it('returns true immediately when permission is already granted', async () => {
    const requestPermission = jest.fn(async () => true);
    const state = createCameraPermissionState({
      status: 'authorized',
      hasPermission: true,
      canRequestPermission: false,
      requestPermission,
    });

    await expect(state.requestPermission()).resolves.toBe(true);
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('requests permission when not determined', async () => {
    const requestPermission = jest.fn(async () => true);
    const state = createCameraPermissionState({
      status: 'not-determined',
      hasPermission: false,
      canRequestPermission: true,
      requestPermission,
    });

    await expect(state.requestPermission()).resolves.toBe(true);
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it('returns false without prompting when permission is denied and cannot be requested', async () => {
    const requestPermission = jest.fn(async () => false);
    const openSettings = jest.fn(async () => undefined);
    const state = createCameraPermissionState(
      {
        status: 'denied',
        hasPermission: false,
        canRequestPermission: false,
        requestPermission,
      },
      openSettings,
    );

    await expect(state.requestPermission()).resolves.toBe(false);
    expect(requestPermission).not.toHaveBeenCalled();

    await state.openSettings();
    expect(openSettings).toHaveBeenCalledTimes(1);
  });
});
