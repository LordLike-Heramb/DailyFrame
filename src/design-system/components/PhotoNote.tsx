import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

const MOODS = ['😊', '😐', '😔', '🎉', '😴'];

/** Give this a `key` per photo, so one photo's draft never carries over to another. */
export function PhotoNote({ photoId }: { photoId: string }) {
  const { colors, radius, typography } = useThemeTokens();
  const { isReady, photoRepo } = usePersistence();
  const [note, setNote] = useState('');
  const [mood, setMood] = useState<string | null>(null);

  const [favorite, setFavorite] = useState(false);

  async function toggleFavorite() {
    await photoRepo.setFavorite(photoId, !favorite);
    setFavorite(!favorite);
  }

  const [tags, setTags] = useState('');

  useEffect(() => {
    if (!isReady) return;
    void photoRepo.isFavorite(photoId).then(setFavorite);
    void photoRepo.getTags(photoId).then(setTags);
    void photoRepo.getNote(photoId).then((saved) => {
      setNote(saved.note ?? '');
      setMood(saved.mood);
    });
  }, [isReady, photoRepo, photoId]);

  async function save() {
    try {
      await photoRepo.setNote(photoId, note.trim() || null, mood);
      await photoRepo.setTags(photoId, tags);
      Alert.alert('Saved', 'Your note has been saved.');
    } catch {
      Alert.alert('Not saved', 'Please try again.');
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" onPress={() => void toggleFavorite()}>
        <Text style={[typography.button, { color: colors.accent, paddingVertical: 10 }]}>
          {favorite ? '★ Favourite' : '☆ Add to favourites'}
        </Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {MOODS.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: mood === item }}
            onPress={() => setMood(mood === item ? null : item)}
            style={{
              padding: 10,
              borderRadius: radius.control,
              backgroundColor: mood === item ? colors.accent : colors.surfaceMuted,
            }}
          >
            <Text style={{ fontSize: 20 }}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={tags}
        onChangeText={setTags}
        placeholder="Tags, separated by commas"
        placeholderTextColor={colors.textSecondary}
        style={[
          typography.body,
          {
            color: colors.textPrimary,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.control,
            padding: 10,
          },
        ]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={140}
          placeholder="A line about this day"
          placeholderTextColor={colors.textSecondary}
          style={[
            typography.body,
            {
              flex: 1,
              color: colors.textPrimary,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.control,
              padding: 10,
            },
          ]}
        />
        <Pressable accessibilityRole="button" onPress={() => void save()} style={{ padding: 12 }}>
          <Text style={[typography.button, { color: colors.accent }]}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}
