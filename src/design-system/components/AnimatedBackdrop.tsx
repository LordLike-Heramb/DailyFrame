import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

export type BackgroundStyle = 'off' | 'glow' | 'flow' | 'bubbles';

// left %, top %, size, x drift, y drift
const SHAPES = {
  glow: [
    [55, -12, 280, 0, 0],
    [-20, 80, 260, 0, 0],
  ],
  flow: [
    [50, -10, 320, -120, 160],
    [-30, 35, 300, 180, -60],
    [40, 75, 280, -100, -180],
  ],
  bubbles: [
    [8, 85, 60, 20, -500],
    [30, 95, 34, -30, -650],
    [55, 80, 90, 25, -420],
    [78, 92, 44, -20, -600],
    [90, 70, 26, -35, -380],
  ],
} as const;

export function AnimatedBackdrop({ kind, color }: { kind: BackgroundStyle; color: string }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (kind !== 'flow' && kind !== 'bubbles') return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    const step = (toValue: number) =>
      Animated.timing(progress, {
        toValue,
        duration: 12000,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    // Respect the system "remove animations" setting.
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(Animated.sequence([step(1), step(0)]));
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [kind, progress]);

  if (kind === 'off') return null;
  const move = (distance: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [0, distance] });

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      {SHAPES[kind].map(([left, top, size, x, y], i) => (
        <Animated.View
          key={`${kind}-${i}`}
          style={{
            position: 'absolute',
            left: `${left}%`,
            top: `${top}%`,
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            opacity: 0.1,
            transform: [{ translateX: move(x) }, { translateY: move(y) }],
          }}
        />
      ))}
    </View>
  );
}
