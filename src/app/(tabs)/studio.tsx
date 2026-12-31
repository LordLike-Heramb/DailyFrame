import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { VideoProject, VideoProjectStatus } from '@/domain/studio/video/VideoProject';

function formatStatusLabel(status: VideoProjectStatus): string {
  switch (status) {
    case 'draft':
    case 'ready':
      return 'Draft';
    case 'exporting':
      return 'Exporting';
    case 'exported':
      return 'Exported';
    case 'failed':
      return 'Failed';
  }
}

export default function StudioScreen() {
  const router = useRouter();
  const { isReady, videoProjectRepo } = usePersistence();
  const { colors, radius, space, typography } = useThemeTokens();
  const [projects, setProjects] = useState<VideoProject[]>([]);

  const loadProjects = useCallback(async () => {
    if (!isReady) {
      return;
    }
    const list = await videoProjectRepo.listAll();
    setProjects(list);
  }, [isReady, videoProjectRepo]);

  useFocusEffect(
    useCallback(() => {
      void loadProjects();
    }, [loadProjects]),
  );

  const handleDeleteProject = (project: VideoProject) => {
    Alert.alert(
      'Delete Video Project',
      `Delete "${project.name}"? Your original photos will not be affected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await videoProjectRepo.delete(project.id);
            await loadProjects();
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ gap: space[5], paddingBottom: space[6] }}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Studio</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Non-destructive photo editing, collages, and memory videos.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            },
          ]}
        >
          <Text style={[typography.heading1, { color: colors.textPrimary }]}>Collage Maker</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Combine multiple photos into a custom grid with borders, spacing, and local export.
          </Text>
          <Pressable
            onPress={() => router.push('/studio/collage')}
            style={[
              styles.button,
              {
                backgroundColor: colors.accent,
                borderRadius: radius.control,
              },
            ]}
          >
            <Text style={[typography.button, { color: '#FFFFFF' }]}>Create Collage</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            },
          ]}
        >
          <Text style={[typography.heading1, { color: colors.textPrimary }]}>Memory Video</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Turn your dated photos into a chronological or highlight memory video locally.
          </Text>
          <View style={{ gap: space[2] }}>
            <Pressable
              onPress={() => router.push('/studio/video?mode=chronological')}
              style={[
                styles.button,
                {
                  backgroundColor: colors.accent,
                  borderRadius: radius.control,
                },
              ]}
            >
              <Text style={[typography.button, { color: '#FFFFFF' }]}>
                New Chronological Video
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/studio/video?mode=highlight')}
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
              <Text style={[typography.button, { color: colors.textPrimary }]}>
                New Highlight Video
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={{ gap: space[3] }}>
          <Text style={[typography.heading2, { color: colors.textPrimary }]}>
            Saved Video Projects
          </Text>
          {projects.length === 0 ? (
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              No saved video projects yet.
            </Text>
          ) : (
            projects.map((project) => (
              <View
                key={project.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.card,
                    padding: space[3],
                    gap: space[2],
                  },
                ]}
              >
                <View style={styles.projectHeader}>
                  <Text style={[typography.heading2, { color: colors.textPrimary, flex: 1 }]}>
                    {project.name}
                  </Text>
                  <Text style={[typography.caption, { color: colors.accent }]}>
                    {formatStatusLabel(project.status)}
                  </Text>
                </View>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {project.projectType === 'chronological' ? 'Chronological' : 'Highlight'} ·{' '}
                  {project.config.aspectRatio} · {project.config.resolution}
                </Text>
                <View style={styles.projectActions}>
                  <Pressable
                    onPress={() => router.push(`/studio/video/${project.id}`)}
                    style={[
                      styles.smallButton,
                      {
                        backgroundColor: colors.accent,
                        borderRadius: radius.control,
                        flex: 1,
                      },
                    ]}
                  >
                    <Text style={[typography.button, { color: '#FFFFFF' }]}>Open & Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleDeleteProject(project)}
                    style={[
                      styles.smallButton,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        borderWidth: 1,
                        borderRadius: radius.control,
                      },
                    ]}
                  >
                    <Text style={[typography.button, { color: colors.textPrimary }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  smallButton: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  projectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  projectActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
});
