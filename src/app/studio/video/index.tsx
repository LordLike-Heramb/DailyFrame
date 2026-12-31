import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import {
  DEFAULT_VIDEO_CONFIG,
  type VideoAspectRatio,
  type VideoProjectType,
  type VideoQuality,
  type VideoSourceScope,
} from '@/domain/studio/video/VideoProject';
import {
  filterPhotosByScope,
  selectHighlightPhotos,
} from '@/domain/studio/video/VideoSelectionEngine';

const ASPECT_RATIOS: readonly VideoAspectRatio[] = ['9:16', '16:9', '1:1'];
const QUALITIES: readonly VideoQuality[] = ['standard', 'high'];

export default function VideoStudioScreen() {
  const router = useRouter();
  const { collectionRepo, photoRepo, videoProjectRepo } = usePersistence();
  const { colors, radius, space, typography } = useThemeTokens();

  const [name, setName] = useState('My Memory Video');
  const [projectType, setProjectType] = useState<VideoProjectType>('chronological');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('9:16');
  const [quality, setQuality] = useState<VideoQuality>('high');
  const [durationSec, setDurationSec] = useState(2.5);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateChronological = async () => {
    if (isCreating) {
      return;
    }

    setIsCreating(true);
    setStatusMessage(null);

    try {
      const scope: VideoSourceScope = { kind: 'all' };
      const collections = await collectionRepo.listActive();
      const photoLists = await Promise.all(
        collections.map((c) => photoRepo.listByCollection(c.id)),
      );
      const allPhotos = photoLists.flat();
      const filtered = filterPhotosByScope(allPhotos, scope);
      const ordered =
        projectType === 'highlight'
          ? selectHighlightPhotos(filtered, { targetCount: 12 })
          : filtered;

      if (ordered.length === 0) {
        setStatusMessage('No eligible photos found for this selection.');
        setIsCreating(false);
        return;
      }

      const durationMs = Math.round(durationSec * 1000);
      const project = await videoProjectRepo.create({
        name: name.trim() || 'Memory Video',
        projectType,
        sourceScope: scope,
        config: {
          ...DEFAULT_VIDEO_CONFIG,
          aspectRatio,
          quality,
          defaultPhotoDurationMs: durationMs,
        },
      });

      await videoProjectRepo.setItems(
        project.id,
        ordered.map((photo) => ({
          photoId: photo.id,
          durationMs,
        })),
      );

      setStatusMessage(`Created "${project.name}" with ${ordered.length} photos.`);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Failed to create video project.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ gap: space[4], paddingBottom: space[6] }}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Memory Video</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Create a chronological video from your local photos.
          </Text>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Project Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="My Memory Video"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.control,
                paddingHorizontal: space[3],
                paddingVertical: space[2],
              },
            ]}
          />
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Mode</Text>
          <View style={styles.row}>
            {(['chronological', 'highlight'] as const).map((mode) => {
              const selected = projectType === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setProjectType(mode)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.button,
                      { color: selected ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {mode === 'chronological' ? 'Full Chronological' : 'Auto Highlights'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Aspect Ratio</Text>
          <View style={styles.row}>
            {ASPECT_RATIOS.map((ratio) => {
              const selected = aspectRatio === ratio;
              return (
                <Pressable
                  key={ratio}
                  onPress={() => setAspectRatio(ratio)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.button,
                      { color: selected ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {ratio}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Quality</Text>
          <View style={styles.row}>
            {QUALITIES.map((q) => {
              const selected = quality === q;
              return (
                <Pressable
                  key={q}
                  onPress={() => setQuality(q)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.button,
                      { color: selected ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {q === 'high' ? 'High (1080p)' : 'Standard'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Photo Duration: {durationSec.toFixed(1)}s
          </Text>
          <View style={styles.row}>
            {[1.5, 2.5, 4.0].map((sec) => {
              const selected = durationSec === sec;
              return (
                <Pressable
                  key={sec}
                  onPress={() => setDurationSec(sec)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.button,
                      { color: selected ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {sec}s
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {statusMessage ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>{statusMessage}</Text>
        ) : null}

        <Pressable
          onPress={handleCreateChronological}
          disabled={isCreating}
          style={[
            styles.button,
            {
              backgroundColor: colors.accent,
              borderRadius: radius.control,
              opacity: isCreating ? 0.6 : 1,
            },
          ]}
        >
          <Text style={[typography.button, { color: '#FFFFFF' }]}>
            {isCreating ? 'Creating...' : 'Create Chronological Project'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.back()}
          style={[
            styles.button,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.control,
            },
          ]}
        >
          <Text style={[typography.button, { color: colors.textPrimary }]}>Back to Studio</Text>
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});
