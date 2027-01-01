import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { isDateInCollection } from '@/domain/calendar/collectionDates';
import type { Collection } from '@/domain/entities/Collection';
import type { Photo } from '@/domain/entities/Photo';

interface Props {
  readonly photos: readonly Photo[];
  readonly onClose: () => void;
  readonly onMoved: () => void;
}

export function MovePhotos({ photos, onClose, onMoved }: Props) {
  const { colors, typography } = useThemeTokens();
  const { collectionRepo, photoRepo } = usePersistence();
  const [targets, setTargets] = useState<Collection[] | null>(null);

  useEffect(() => {
    void collectionRepo.listActive().then((all) =>
      // Only collections that accept every selected date are offered.
      setTargets(
        all.filter((c) =>
          photos.every(
            (p) => p.collectionId !== c.id && isDateInCollection(c, p.assignedLocalDate),
          ),
        ),
      ),
    );
  }, [collectionRepo, photos]);

  async function move(target: Collection) {
    try {
      await photoRepo.movePhotos(
        photos.map((p) => p.id),
        target.id,
      );
      onMoved();
    } catch {
      Alert.alert('Not moved', 'Please try again.');
    }
  }

  const row = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ padding: 14 }}>
      <Text style={[typography.button, { color: colors.accent }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal transparent visible onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#000a' }}>
        <ScrollView
          style={{ flexGrow: 0, borderRadius: 16, backgroundColor: colors.surface }}
          contentContainerStyle={{ padding: 16 }}
        >
          <Text style={[typography.heading3, { color: colors.textPrimary }]}>Move to</Text>
          {targets?.length === 0 ? (
            <Text style={{ color: colors.textSecondary }}>
              No other collection accepts these dates.
            </Text>
          ) : null}
          {targets?.map((c) => (
            <View key={c.id}>{row(c.name, () => void move(c))}</View>
          ))}
          {row('Cancel', onClose)}
        </ScrollView>
      </View>
    </Modal>
  );
}
