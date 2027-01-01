import { Image } from 'expo-image';
import { syncWidget } from '@/platform/widget/syncWidget';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

interface Memory {
  id: string;
  year: string;
  uri: string;
}

export function OnThisDay() {
  const router = useRouter();
  const { colors, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo, photoStorage } = usePersistence();
  const [memories, setMemories] = useState<Memory[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!isReady) return;
      void (async () => {
        const now = new Date();
        const monthDay = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const found: Memory[] = [];
        const todayKey = `${now.getFullYear()}-${monthDay}`;
        let todayUri: string | null = null;
        for (const collection of await collectionRepo.listActive()) {
          for (const photo of await photoRepo.listByCollection(collection.id)) {
            const date = photo.assignedLocalDate;
            if (date === todayKey) {
              const current = await photoRepo.findMediaAssetById(photo.originalAssetId);
              if (current) todayUri = photoStorage.resolveRelativePath(current.relativePath);
            }
            if (date.slice(5) !== monthDay || Number(date.slice(0, 4)) >= now.getFullYear()) {
              continue;
            }
            const asset = await photoRepo.findMediaAssetById(photo.originalAssetId);
            if (asset) {
              found.push({
                id: photo.id,
                year: date.slice(0, 4),
                uri: photoStorage.resolveRelativePath(asset.relativePath),
              });
            }
          }
        }
        setMemories(found);
        await syncWidget(todayKey, todayUri).catch(() => undefined);
      })().catch(() => setMemories([]));
    }, [isReady, collectionRepo, photoRepo, photoStorage]),
  );

  if (memories.length === 0) return null;
  return (
    <View style={{ gap: 8, paddingBottom: 12 }}>
      <Text style={[typography.heading3, { color: colors.textPrimary }]}>On this day</Text>
      <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
        {memories.map((memory) => (
          <Pressable key={memory.id} onPress={() => router.push(`/photos/${memory.id}`)}>
            <Image
              source={{ uri: memory.uri }}
              style={{ width: 96, height: 96, borderRadius: 12 }}
              contentFit="cover"
            />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{memory.year}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
