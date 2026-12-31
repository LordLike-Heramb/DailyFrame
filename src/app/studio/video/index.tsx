import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Collection } from '@/domain/entities/Collection';
import {
  DEFAULT_VIDEO_CONFIG,
  type TransitionType,
  type VideoAspectRatio,
  type VideoProjectType,
  type VideoResolution,
  type VideoSourceScope,
} from '@/domain/studio/video/VideoProject';
import {
  filterPhotosByScope,
  selectHighlightPhotos,
} from '@/domain/studio/video/VideoSelectionEngine';

const ASPECT_RATIOS: readonly VideoAspectRatio[] = ['9:16', '16:9', '1:1'];
const RESOLUTIONS: readonly VideoResolution[] = ['720p', '1080p'];
const TRANSITIONS: readonly TransitionType[] = ['none', 'fade', 'cross-dissolve'];

export default function VideoStudioScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { isReady, collectionRepo, photoRepo, videoProjectRepo } = usePersistence();
  const { colors, radius, space, typography } = useThemeTokens();

  const [name, setName] = useState('My Memory Video');
  const [projectType, setProjectType] = useState<VideoProjectType>(
    mode === 'highlight' ? 'highlight' : 'chronological',
  );
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('9:16');
  const [resolution, setResolution] = useState<VideoResolution>('1080p');
  const [durationSec, setDurationSec] = useState(2.5);
  const [transitionType, setTransitionType] = useState<TransitionType>('cross-dissolve');
  const [highlightCount, setHighlightCount] = useState(12);
  const [openingTitle, setOpeningTitle] = useState('My Memory Video');
  const [closingMessage, setClosingMessage] = useState('DailyFrame');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    void collectionRepo.listActive().then(setCollections);
  }, [isReady, collectionRepo]);

  const handleCreateProject = async () => {
    if (isCreating) {
      return;
    }

    setIsCreating(true);
    setStatusMessage(null);

    try {
      const targetCollection = collections.find((c) => c.id === selectedCollectionId);
      const scope: VideoSourceScope = targetCollection
        ? { kind: 'collection', collectionId: targetCollection.id }
        : { kind: 'all' };

      const photoLists = targetCollection
        ? [await photoRepo.listByCollection(targetCollection.id)]
        : await Promise.all(collections.map((c) => photoRepo.listByCollection(c.id)));

      const allPhotos = photoLists.flat();
      const filtered = filterPhotosByScope(allPhotos, scope);
      const ordered =
        projectType === 'highlight'
          ? selectHighlightPhotos(filtered, { targetCount: highlightCount })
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
          resolution,
          quality: resolution === '1080p' ? 'high' : 'standard',
          defaultPhotoDurationMs: durationMs,
          transition: {
            type: transitionType,
            durationMs: transitionType === 'none' ? 0 : 500,
          },
          titleCards: {
            openingTitle: openingTitle.trim() || name.trim() || 'Memory Video',
            openingSubtitle: null,
            closingMessage: closingMessage.trim() || 'DailyFrame',
            durationMs: 2000,
          },
        },
      });

      await videoProjectRepo.setItems(
        project.id,
        ordered.map((photo) => ({
          photoId: photo.id,
          durationMs,
        })),
      );

      router.replace(`/studio/video/${project.id}`);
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
            Configure your local video project and review the timeline.
          </Text>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Project Name</Text>
          <TextInput
            value={name}
            onChangeText={(text) => {
              setName(text);
              setOpeningTitle(text);
            }}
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
            {(['chronological', 'highlight'] as const).map((m) => {
              const selected = projectType === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setProjectType(m)}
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
                    {m === 'chronological' ? 'Full Chronological' : 'Auto Highlights'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Source</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.row}>
              <Pressable
                onPress={() => setSelectedCollectionId(null)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selectedCollectionId === null ? colors.accent : colors.surface,
                    borderColor: selectedCollectionId === null ? colors.accent : colors.border,
                    borderRadius: radius.control,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.button,
                    { color: selectedCollectionId === null ? '#FFFFFF' : colors.textPrimary },
                  ]}
                >
                  All Photos
                </Text>
              </Pressable>
              {collections.map((col) => {
                const selected = selectedCollectionId === col.id;
                return (
                  <Pressable
                    key={col.id}
                    onPress={() => setSelectedCollectionId(col.id)}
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
                      {col.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {projectType === 'highlight' ? (
          <View style={{ gap: space[2] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Max Highlight Photos: {highlightCount}
            </Text>
            <View style={styles.row}>
              {[12, 20, 30].map((count) => {
                const selected = highlightCount === count;
                return (
                  <Pressable
                    key={count}
                    onPress={() => setHighlightCount(count)}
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
                      {count} photos
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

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
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Resolution</Text>
          <View style={styles.row}>
            {RESOLUTIONS.map((res) => {
              const selected = resolution === res;
              return (
                <Pressable
                  key={res}
                  onPress={() => setResolution(res)}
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
                    {res}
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

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Transition</Text>
          <View style={styles.row}>
            {TRANSITIONS.map((t) => {
              const selected = transitionType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setTransitionType(t)}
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
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Closing Message</Text>
          <TextInput
            value={closingMessage}
            onChangeText={setClosingMessage}
            placeholder="DailyFrame"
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

        {statusMessage ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>{statusMessage}</Text>
        ) : null}

        <Pressable
          onPress={handleCreateProject}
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
            {isCreating ? 'Creating...' : 'Create & Review Timeline'}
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
    flexWrap: 'wrap',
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
