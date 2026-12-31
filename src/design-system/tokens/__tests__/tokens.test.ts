import { darkColors, lightColors, space, typography } from '../index';

describe('design tokens', () => {
  it('defines matching light and dark semantic color keys', () => {
    expect(Object.keys(lightColors).sort()).toEqual(Object.keys(darkColors).sort());
  });

  it('uses 4dp base unit for spacing scale', () => {
    expect(space[0]).toBe(0);
    expect(space[1]).toBe(4);
    expect(space[4]).toBe(16);
    expect(space[16]).toBe(64);
  });

  it('defines all required typography styles', () => {
    expect(typography.display.fontSize).toBe(32);
    expect(typography.body.fontSize).toBe(16);
    expect(typography.caption.fontSize).toBe(12);
  });
});
