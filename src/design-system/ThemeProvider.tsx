import { File, Paths } from 'expo-file-system';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import type { BackgroundStyle } from './components/AnimatedBackdrop';
import { DAISY_THEMES } from './tokens/themes';
import { darkColors, lightColors, type ColorTokens } from './tokens/colors';

export type ThemePresetId = string;
type BaseThemeId = 'sage' | 'midnight' | 'amber' | 'rose';
export type AppearanceMode = 'system' | 'dark' | 'light';

export interface ThemePresetMeta {
  readonly id: ThemePresetId;
  readonly label: string;
  readonly swatch: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  { id: 'sage', label: 'Sage', swatch: '#98B49E' },
  { id: 'midnight', label: 'Midnight', swatch: '#7C8CFF' },
  { id: 'amber', label: 'Amber', swatch: '#E0A458' },
  { id: 'rose', label: 'Rose', swatch: '#E08E9D' },
  ...DAISY_THEMES.map((t) => ({ id: t.id, label: t.label, swatch: t.colors.accent })),
];

const PRESET_OVERRIDES: Record<
  BaseThemeId,
  {
    dark: Partial<ColorTokens>;
    light: Partial<ColorTokens>;
  }
> = {
  sage: { dark: {}, light: {} },
  midnight: {
    dark: {
      background: '#0D101B',
      surface: '#151A2C',
      surfaceMuted: '#1E253D',
      border: '#2B3554',
      accent: '#7C8CFF',
      accentContrast: '#0D101B',
    },
    light: {
      background: '#F4F6FC',
      surface: '#FFFFFF',
      surfaceMuted: '#E9EEF9',
      border: '#D5DDF0',
      accent: '#4F5FE3',
      accentContrast: '#FFFFFF',
    },
  },
  amber: {
    dark: {
      background: '#16120E',
      surface: '#211B15',
      surfaceMuted: '#2C241C',
      border: '#3D3227',
      accent: '#E0A458',
      accentContrast: '#16120E',
    },
    light: {
      background: '#FAF6F0',
      surface: '#FFFFFF',
      surfaceMuted: '#F2EAE0',
      border: '#E2D6C5',
      accent: '#B57424',
      accentContrast: '#FFFFFF',
    },
  },
  rose: {
    dark: {
      background: '#171014',
      surface: '#22181E',
      surfaceMuted: '#2E2129',
      border: '#412F3A',
      accent: '#E08E9D',
      accentContrast: '#171014',
    },
    light: {
      background: '#FBF5F7',
      surface: '#FFFFFF',
      surfaceMuted: '#F5E9EE',
      border: '#E6D4DC',
      accent: '#B85468',
      accentContrast: '#FFFFFF',
    },
  },
};

export interface UserPreferences {
  themePreset: ThemePresetId;
  appearanceMode: AppearanceMode;
  displayName: string;
  ambientBlurEnabled: boolean;
  backgroundStyle: BackgroundStyle;
  backgroundImage: string | null;
  appLock: boolean;
  defaultFlash: 'off' | 'auto' | 'on';
}

const DEFAULT_PREFERENCES: UserPreferences = {
  themePreset: 'sage',
  appearanceMode: 'system',
  displayName: '',
  ambientBlurEnabled: true,
  backgroundStyle: 'flow',
  backgroundImage: null,
  appLock: false,
  defaultFlash: 'off',
};

interface ThemeContextValue {
  preferences: UserPreferences;
  isDark: boolean;
  colors: ColorTokens;
  setThemePreset: (preset: ThemePresetId) => void;
  setAppearanceMode: (mode: AppearanceMode) => void;
  setDisplayName: (name: string) => void;
  setAmbientBlurEnabled: (enabled: boolean) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getPrefsFile(): File | null {
  try {
    return new File(Paths.document, 'dailyframe-preferences.json');
  } catch {
    return null;
  }
}

function loadInitialPreferences(): UserPreferences {
  try {
    const file = getPrefsFile();
    if (file?.exists) {
      const raw = file.textSync();
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      return { ...DEFAULT_PREFERENCES, ...parsed };
    }
  } catch {
    // Ignore corrupt/missing preferences and use defaults
  }
  return DEFAULT_PREFERENCES;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preferences, setPreferences] = useState<UserPreferences>(loadInitialPreferences);

  const persistPreferences = useCallback((next: UserPreferences) => {
    try {
      const file = getPrefsFile();
      file?.write(JSON.stringify(next));
    } catch {
      // Ignore write failures
    }
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        persistPreferences(next);
        return next;
      });
    },
    [persistPreferences],
  );

  const daisy = DAISY_THEMES.find((t) => t.id === preferences.themePreset);
  const systemOrChosenDark =
    preferences.appearanceMode === 'system'
      ? systemScheme === 'dark'
      : preferences.appearanceMode === 'dark';
  // The extra themes are designed as either light or dark, so they ignore the mode.
  const isDark = daisy ? daisy.isDark : systemOrChosenDark;

  const colors = useMemo<ColorTokens>(() => {
    if (daisy) return daisy.colors;
    const base = isDark ? darkColors : lightColors;
    const overrides =
      PRESET_OVERRIDES[preferences.themePreset as BaseThemeId]?.[isDark ? 'dark' : 'light'] ?? {};
    return { ...base, ...overrides };
  }, [daisy, isDark, preferences.themePreset]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preferences,
      isDark,
      colors,
      setThemePreset: (themePreset) => updatePreferences({ themePreset }),
      setAppearanceMode: (appearanceMode) => updatePreferences({ appearanceMode }),
      setDisplayName: (displayName) => updatePreferences({ displayName }),
      setAmbientBlurEnabled: (ambientBlurEnabled) => updatePreferences({ ambientBlurEnabled }),
      updatePreferences,
    }),
    [colors, isDark, preferences, updatePreferences],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
