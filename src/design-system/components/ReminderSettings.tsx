import { useFocusEffect } from 'expo-router';
import { PickerField } from './PickerField';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Collection } from '@/domain/entities/Collection';
import { ReminderScheduler } from '@/platform/notifications/ReminderScheduler';

export function ReminderSettings() {
  const { colors, radius, space, typography } = useThemeTokens();
  const { isReady, collectionRepo } = usePersistence();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [times, setTimes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (isReady) setCollections(await collectionRepo.listActive());
  }, [isReady, collectionRepo]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function save(c: Collection, enabled: boolean) {
    const time = times[c.id] ?? c.reminderLocalTime ?? '20:00';
    const outcome = await new ReminderScheduler().syncCollectionReminder({
      collectionId: c.id,
      collectionName: c.name,
      enabled,
      localTime: time,
    });
    if (outcome.status === 'permission_denied' || outcome.status === 'invalid_time') {
      Alert.alert(
        'Reminder not saved',
        outcome.status === 'invalid_time' ? 'Choose a time.' : 'Allow notifications first.',
      );
      return;
    }
    await collectionRepo.updateReminder(c.id, enabled, time);
    await load();
    Alert.alert('Saved', enabled ? `${c.name}: daily at ${time}` : `${c.name}: reminder off`);
  }

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        padding: space[4],
        gap: space[3],
      }}
    >
      <Text style={[typography.heading3, { color: colors.textPrimary }]}>Reminders</Text>
      {collections.map((c) => (
        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Text style={[typography.body, { flex: 1, color: colors.textPrimary }]}>{c.name}</Text>
          <PickerField
            mode="time"
            value={times[c.id] ?? c.reminderLocalTime ?? '20:00'}
            onChange={(v) => setTimes((t) => ({ ...t, [c.id]: v }))}
          />
          <Pressable onPress={() => void save(c, true)} style={{ padding: space[2] }}>
            <Text style={[typography.button, { color: colors.accent }]}>Save</Text>
          </Pressable>
          <Switch value={c.reminderEnabled} onValueChange={(v) => void save(c, v)} />
        </View>
      ))}
    </View>
  );
}
