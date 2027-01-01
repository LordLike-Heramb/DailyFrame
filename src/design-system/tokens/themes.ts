import { darkColors, lightColors, type ColorTokens } from './colors';

// name, dark?, background, surface, muted, border, text, secondary text, accent, on-accent
const ROWS = `
cupcake 0 FAF7F5 FFFFFF EFEAE6 E2DBD5 291334 6B5B73 0F7F89 FFFFFF
emerald 0 FFFFFF F6F8F7 E8EEEB D5DFDA 333C4D 5F6B7A 16794A FFFFFF
retro 0 ECE3CA F5EEDA E0D5B8 CCBF9C 332D23 625A48 B14A45 FFFFFF
pastel 0 FFFFFF FAF7FB F0E9F4 E2D6E9 3D3047 71627C 7E5AA8 FFFFFF
lemonade 0 F8FDEF FFFFFF ECF5D8 DAE8BC 2B3318 59633F 4D7C0F FFFFFF
winter 0 F2F7FF FFFFFF E3EDFA CEDDF2 25324A 55637D 0A66D6 FFFFFF
synthwave 1 1A103D 24184F 30215F 45327C F9F7FD C3B7E6 F471B5 1A103D
cyberpunk 0 FFEE57 FFF58F F5E02E D9C400 1A1625 47415A B0105C FFFFFF
dracula 1 282A36 303341 3A3D4E 4D5166 F8F8F2 BFC2D4 BD93F9 282A36
forest 1 171212 211B1B 2B2323 3E3333 E8E2E2 B3A9A9 3EBD6F 0B1F12
aqua 1 0B2A4A 10365E 174574 235A91 E6F4FF A9C7E2 2DD4D4 06282A
coffee 1 20161F 2A1E29 362734 4B3849 EADFD3 BBAA9E DB924B 20161F
black 1 000000 0E0E0E 1A1A1A 2E2E2E F5F5F5 ABABAB FFFFFF 000000
nord 1 2E3440 3B4252 434C5E 4C566A ECEFF4 C0C8D8 88C0D0 2E3440
`;

export interface DaisyTheme {
  readonly id: string;
  readonly label: string;
  readonly isDark: boolean;
  readonly colors: ColorTokens;
}

export const DAISY_THEMES: readonly DaisyTheme[] = ROWS.trim()
  .split('\n')
  .map((row) => {
    const [id = '', dark, ...hex] = row.split(' ');
    const [background, surface, surfaceMuted, border, textPrimary, textSecondary, accent, on] =
      hex.map((h) => `#${h}`) as [string, string, string, string, string, string, string, string];
    const isDark = dark === '1';
    return {
      id,
      label: id.charAt(0).toUpperCase() + id.slice(1),
      isDark,
      colors: {
        ...(isDark ? darkColors : lightColors),
        background,
        surface,
        surfaceMuted,
        border,
        textPrimary,
        textSecondary,
        accent,
        accentContrast: on,
      },
    };
  });
