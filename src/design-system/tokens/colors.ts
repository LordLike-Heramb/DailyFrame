export interface ColorTokens {
  background: string;
  surface: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentContrast: string;
  border: string;
  danger: string;
  warning: string;
  overlay: string;
}

export const lightColors: ColorTokens = {
  background: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceMuted: '#EEEAE2',
  textPrimary: '#202321',
  textSecondary: '#666D68',
  accent: '#557C69',
  accentContrast: '#FFFFFF',
  border: '#DEDCD5',
  danger: '#B64D48',
  warning: '#946A2E',
  overlay: '#10151299',
};

export const darkColors: ColorTokens = {
  background: '#111315',
  surface: '#1B1F22',
  surfaceMuted: '#252A2E',
  textPrimary: '#F3F1EC',
  textSecondary: '#AEB5B0',
  accent: '#8DB59D',
  accentContrast: '#102016',
  border: '#343A3E',
  danger: '#F08A83',
  warning: '#E4B96F',
  overlay: '#000000AA',
};
