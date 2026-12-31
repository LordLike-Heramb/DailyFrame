import type { TextStyle } from 'react-native';

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '600',
  },
  heading1: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
  },
  heading2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
  },
  heading3: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  },
  bodySmall: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  button: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
} as const satisfies Record<string, TextStyle>;
