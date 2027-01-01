import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

interface Slide {
  date: string;
  uri: string;
}

/** Year in review: this year's photos played in date order. */
export default function RecapScreen() {
  const router = useRouter();
  const { colors, typography } = useThemeTokens();
  const { isReady, photoRepo, photoStorage } = usePersistence();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [slides, setSlides] = useState<Slide[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!isReady) return;
      let stale = false;
      void photoRepo.search(`${year}-`, false).then((found) => {
        if (stale) return;
        const ordered = [...found].reverse();
        setSlides(
          ordered
            .filter((p) => p.date.startsWith(`${year}-`))
            .map((p) => ({ date: p.date, uri: photoStorage.resolveRelativePath(p.path) })),
        );
        setIndex(0);
      });
      return () => {
        stale = true;
      };
    }, [isReady, photoRepo, photoStorage, year]),
  );

  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 1500);
    return () => clearInterval(timer);
  }, [playing, slides.length]);

  const button = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ padding: 14 }}>
      <Text style={[typography.button, { color: colors.accent }]}>{label}</Text>
    </Pressable>
  );
  const slide = slides[index];

  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {button('Back', () => router.back())}
        {button('‹', () => setYear(year - 1))}
        <Text style={[typography.heading2, { color: colors.textPrimary }]}>{year}</Text>
        {button('›', () => setYear(year + 1))}
      </View>
      {slide ? (
        <>
          <Image source={{ uri: slide.uri }} style={{ flex: 1 }} contentFit="contain" />
          <Text style={[typography.body, { color: colors.textPrimary, textAlign: 'center' }]}>
            {slide.date} · {index + 1} of {slides.length}
          </Text>
          {button(playing ? 'Pause' : 'Play', () => setPlaying(!playing))}
        </>
      ) : (
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          No photos in this year.
        </Text>
      )}
    </ScreenContainer>
  );
}
