import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import type { CollectionId } from '@/domain/value-objects/Id';

/** Faint copy of the collection's latest photo, to line up the next shot. */
export function GhostOverlay({ collectionId }: { collectionId: CollectionId }) {
  const { photoRepo, photoStorage } = usePersistence();
  const [on, setOn] = useState(false);
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    if (!on) return;
    let stale = false;
    void (async () => {
      const latest = (await photoRepo.listByCollection(collectionId))
        .slice()
        .sort((a, b) => a.assignedLocalDate.localeCompare(b.assignedLocalDate))
        .at(-1);
      const asset = latest ? await photoRepo.findMediaAssetById(latest.originalAssetId) : null;
      if (!stale) setUri(asset ? photoStorage.resolveRelativePath(asset.relativePath) : null);
    })().catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [on, collectionId, photoRepo, photoStorage]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {on && uri ? (
        <View style={[StyleSheet.absoluteFill, styles.ghost]} pointerEvents="none">
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        onPress={() => setOn(!on)}
        style={styles.toggle}
      >
        <Text style={styles.label}>{on ? 'Ghost on' : 'Ghost off'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { opacity: 0.3 },
  toggle: {
    position: 'absolute',
    left: 12,
    top: '45%',
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  label: { color: '#fff' },
});
