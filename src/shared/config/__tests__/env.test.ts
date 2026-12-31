import { getAppConfig } from '../env';

describe('getAppConfig', () => {
  const originalEnv = process.env.EXPO_PUBLIC_APP_ENV;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.EXPO_PUBLIC_APP_ENV;
    } else {
      process.env.EXPO_PUBLIC_APP_ENV = originalEnv;
    }
  });

  it('defaults to development environment and offlineOnly=true', () => {
    delete process.env.EXPO_PUBLIC_APP_ENV;
    const config = getAppConfig();
    expect(config.environment).toBe('development');
    expect(config.offlineOnly).toBe(true);
    expect(config.appName).toBeTruthy();
  });

  it('respects EXPO_PUBLIC_APP_ENV when set to production', () => {
    process.env.EXPO_PUBLIC_APP_ENV = 'production';
    expect(getAppConfig().environment).toBe('production');
  });
});
