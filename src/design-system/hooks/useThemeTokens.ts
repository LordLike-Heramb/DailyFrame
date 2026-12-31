import { useColorScheme } from 'react-native';

import { darkColors, lightColors, radius, space, touchTarget, typography } from '../tokens';

export function useThemeTokens() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  return {
    isDark,
    colors: isDark ? darkColors : lightColors,
    space,
    radius,
    touchTarget,
    typography,
  };
}
