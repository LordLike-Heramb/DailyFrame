import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** Full-screen photo: pinch to zoom, drag to move, double tap to toggle. */
export function ZoomViewer({ uri, onClose }: { uri: string; onClose: () => void }) {
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const reset = () => {
    'worklet';
    scale.set(withTiming(1));
    x.set(withTiming(0));
    y.set(withTiming(0));
  };

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.set(scale.get());
    })
    .onUpdate((e) => {
      scale.set(Math.min(5, Math.max(1, startScale.get() * e.scale)));
    })
    .onEnd(() => {
      if (scale.get() <= 1) reset();
    });
  const pan = Gesture.Pan()
    .onStart(() => {
      startX.set(x.get());
      startY.set(y.get());
    })
    .onUpdate((e) => {
      if (scale.get() <= 1) return;
      x.set(startX.get() + e.translationX);
      y.set(startY.get() + e.translationY);
    });
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.get() > 1) reset();
      else scale.set(withTiming(2.5));
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <Modal visible onRequestClose={onClose} animationType="fade">
      <GestureHandlerRootView style={styles.root}>
        <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
          <Animated.View style={[styles.fill, style]}>
            <Image source={{ uri }} style={styles.fill} contentFit="contain" />
          </Animated.View>
        </GestureDetector>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  fill: { flex: 1 },
  close: { position: 'absolute', top: 40, right: 16, padding: 14 },
  closeText: { color: '#fff', fontSize: 16, textShadowColor: '#000', textShadowRadius: 4 },
});
