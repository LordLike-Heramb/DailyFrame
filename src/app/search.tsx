import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, TextInput } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

type Result = Awaited<ReturnType<ReturnType<typeof usePersistence>['photoRepo']['search']>>[number];

export default function SearchScreen() {
  const router = useRouter();
  const { colors, radius, space, typography } = useThemeTokens();
  const { isReady, photoRepo, photoStorage } = usePersistence();
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [results, setResults] = useState<Result[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!isReady) return;
      let stale = false;
      void photoRepo.search(query.trim(), favoritesOnly).then((found) => {
        if (!stale) setResults(found);
      });
      return () => {
        stale = true;
      };
    }, [isReady, photoRepo, query, favoritesOnly]),
  );

  const link = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: space[3] }}>
      <Text style={[typography.button, { color: colors.accent }]}>{label}</Text>
    </Pressable>
  );

  return (
    <ScreenContainer>
      {link('Back', () => router.back())}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Tag, note, mood, date or collection"
        placeholderTextColor={colors.textSecondary}
        style={{
          color: colors.textPrimary,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.control,
          padding: space[3],
        }}
      />
      {link(favoritesOnly ? '★ Favourites only' : '☆ Show favourites only', () =>
        setFavoritesOnly((v) => !v),
      )}
      <FlatList
        data={results}
        numColumns={3}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={[typography.body, { color: colors.textSecondary }]}>No photos found.</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityLabel={`Photo from ${item.date}`}
            onPress={() => router.push(`/photos/${item.id}`)}
            style={{ width: '33.33%', aspectRatio: 1, padding: 2 }}
          >
            <Image
              source={{ uri: photoStorage.resolveRelativePath(item.path) }}
              style={{ flex: 1, borderRadius: radius.control }}
              contentFit="cover"
            />
          </Pressable>
        )}
      />
    </ScreenContainer>
  );
}
