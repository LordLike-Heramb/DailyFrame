import Constants from 'expo-constants';

export interface AppConfig {
  readonly appName: string;
  readonly appVersion: string;
  readonly environment: 'development' | 'preview' | 'production';
  readonly offlineOnly: true;
}

function resolveEnvironment(): AppConfig['environment'] {
  const raw = process.env.EXPO_PUBLIC_APP_ENV;
  if (raw === 'production' || raw === 'preview') {
    return raw;
  }
  return 'development';
}

export function getAppConfig(): AppConfig {
  return {
    appName: Constants.expoConfig?.name ?? 'DailyFrame',
    appVersion: Constants.expoConfig?.version ?? '1.0.0',
    environment: resolveEnvironment(),
    offlineOnly: true,
  };
}
