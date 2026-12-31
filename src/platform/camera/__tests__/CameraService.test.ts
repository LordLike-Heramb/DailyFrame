import {
  capturePhotoWithOutput,
  clampExposure,
  clampZoom,
  resolveFlashMode,
} from '../CameraService';
import type { CameraCapabilities } from '../types';

const mockCapabilities: CameraCapabilities = {
  hasFlash: true,
  supportedFlashModes: ['off', 'on', 'auto'],
  minZoom: 1,
  maxZoom: 5,
  supportsFocus: true,
  supportsExposure: true,
  minExposure: -2,
  maxExposure: 2,
};

const unsupportedCapabilities: CameraCapabilities = {
  hasFlash: false,
  supportedFlashModes: ['off'],
  minZoom: 1,
  maxZoom: 1,
  supportsFocus: false,
  supportsExposure: false,
  minExposure: 0,
  maxExposure: 0,
};

describe('CameraService', () => {
  it('clamps zoom and exposure to device capabilities', () => {
    expect(clampZoom(0.5, mockCapabilities)).toBe(1);
    expect(clampZoom(10, mockCapabilities)).toBe(5);
    expect(clampZoom(2.5, mockCapabilities)).toBe(2.5);

    expect(clampExposure(-5, mockCapabilities)).toBe(-2);
    expect(clampExposure(5, mockCapabilities)).toBe(2);
    expect(clampExposure(1, unsupportedCapabilities)).toBe(0);
  });

  it('resolves flash mode safely when flash is unsupported', () => {
    expect(resolveFlashMode('on', unsupportedCapabilities)).toBe('off');
    expect(resolveFlashMode('auto', mockCapabilities)).toBe('auto');
  });

  it('captures photo, normalizes file URI, and disposes native photo instance', async () => {
    const dispose = jest.fn();
    const saveToTemporaryFileAsync = jest.fn(async () => '/tmp/photo.jpg');
    const capturePhoto = jest.fn(async () => ({
      width: 4000,
      height: 3000,
      saveToTemporaryFileAsync,
      dispose,
    }));

    const result = await capturePhotoWithOutput({ capturePhoto } as never, 'on');

    expect(capturePhoto).toHaveBeenCalledWith({ flashMode: 'on' }, {});
    expect(result.uri).toBe('file:///tmp/photo.jpg');
    expect(result.width).toBe(4000);
    expect(result.height).toBe(3000);
  });
});
