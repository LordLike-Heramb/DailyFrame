import { useColorScheme } from 'react-native';

import { useThemeContext } from '../ThemeProvider';
import { darkColors, lightColors, radius, space, touchTarget, typography } from '../tokens';

export function useThemeTokens() {
  const ctx = useThemeContext();
  const colorScheme = useColorScheme();
  const isDark = ctx ? ctx.isDark : colorScheme === 'dark';
  const colors = ctx ? ctx.colors : isDark ? darkColors : lightColors;

  return {
    isDark,
    colors,
    space,
    radius,
    touchTarget,
    typography,
    preferences: ctx?.preferences ?? null,
  };
}
