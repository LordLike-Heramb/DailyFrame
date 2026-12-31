import React from 'react';
import { StyleSheet, View } from 'react-native';

export type TabIconName = 'collections' | 'calendar' | 'studio' | 'settings';

interface TabIconProps {
  name: TabIconName;
  color: string;
  focused: boolean;
}

export function TabIcon({ name, color, focused }: TabIconProps) {
  const opacity = focused ? 1 : 0.78;

  switch (name) {
    case 'collections':
      return (
        <View style={[styles.box, { opacity }]} accessibilityElementsHidden>
          <View style={styles.gridRow}>
            <View
              style={[
                styles.gridCell,
                { borderColor: color, backgroundColor: focused ? color : 'transparent' },
              ]}
            />
            <View style={[styles.gridCell, { borderColor: color }]} />
          </View>
          <View style={styles.gridRow}>
            <View style={[styles.gridCell, { borderColor: color }]} />
            <View
              style={[
                styles.gridCell,
                { borderColor: color, backgroundColor: focused ? color : 'transparent' },
              ]}
            />
          </View>
        </View>
      );

    case 'calendar':
      return (
        <View style={[styles.box, { opacity }]} accessibilityElementsHidden>
          <View style={styles.calRings}>
            <View style={[styles.calRing, { backgroundColor: color }]} />
            <View style={[styles.calRing, { backgroundColor: color }]} />
          </View>
          <View style={[styles.calBody, { borderColor: color }]}>
            <View style={[styles.calHeader, { backgroundColor: color }]} />
            <View style={styles.calDots}>
              <View style={[styles.calDot, { backgroundColor: color }]} />
              <View style={[styles.calDot, { backgroundColor: color }]} />
              <View style={[styles.calDot, { backgroundColor: color }]} />
            </View>
          </View>
        </View>
      );

    case 'studio':
      return (
        <View style={[styles.box, { opacity }]} accessibilityElementsHidden>
          <View style={[styles.studioFrame, { borderColor: color }]}>
            <View
              style={[
                styles.studioPaneLeft,
                { backgroundColor: focused ? color : 'transparent', borderColor: color },
              ]}
            />
            <View style={styles.studioPaneRight}>
              <View style={[styles.studioPaneSmall, { borderColor: color }]} />
              <View
                style={[
                  styles.studioPaneSmall,
                  { backgroundColor: focused ? color : 'transparent', borderColor: color },
                ]}
              />
            </View>
          </View>
        </View>
      );

    case 'settings':
      return (
        <View style={[styles.box, { opacity }]} accessibilityElementsHidden>
          <View style={styles.sliderRow}>
            <View style={[styles.sliderTrack, { backgroundColor: color }]} />
            <View
              style={[
                styles.sliderKnob,
                { borderColor: color, backgroundColor: focused ? color : '#111613', left: 3 },
              ]}
            />
          </View>
          <View style={styles.sliderRow}>
            <View style={[styles.sliderTrack, { backgroundColor: color }]} />
            <View
              style={[
                styles.sliderKnob,
                { borderColor: color, backgroundColor: focused ? color : '#111613', right: 3 },
              ]}
            />
          </View>
          <View style={styles.sliderRow}>
            <View style={[styles.sliderTrack, { backgroundColor: color }]} />
            <View
              style={[
                styles.sliderKnob,
                { borderColor: color, backgroundColor: focused ? color : '#111613', left: 8 },
              ]}
            />
          </View>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  box: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 3,
    marginBottom: 3,
  },
  gridCell: {
    width: 8,
    height: 8,
    borderRadius: 2.5,
    borderWidth: 1.7,
  },
  calRings: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 12,
    marginBottom: -2,
    zIndex: 1,
  },
  calRing: {
    width: 2.2,
    height: 4,
    borderRadius: 1,
  },
  calBody: {
    width: 18,
    height: 16,
    borderRadius: 3.5,
    borderWidth: 1.7,
    overflow: 'hidden',
    alignItems: 'center',
  },
  calHeader: {
    width: '100%',
    height: 4,
  },
  calDots: {
    flexDirection: 'row',
    gap: 2.5,
    marginTop: 3.5,
  },
  calDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
  },
  studioFrame: {
    width: 19,
    height: 17,
    borderRadius: 3.5,
    borderWidth: 1.7,
    padding: 2,
    flexDirection: 'row',
    gap: 2,
  },
  studioPaneLeft: {
    flex: 1,
    borderRadius: 1.5,
    borderWidth: 1.2,
  },
  studioPaneRight: {
    flex: 1,
    gap: 2,
  },
  studioPaneSmall: {
    flex: 1,
    borderRadius: 1.5,
    borderWidth: 1.2,
  },
  sliderRow: {
    width: 18,
    height: 6,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrack: {
    width: '100%',
    height: 1.8,
    borderRadius: 1,
  },
  sliderKnob: {
    position: 'absolute',
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    borderWidth: 1.6,
  },
});
