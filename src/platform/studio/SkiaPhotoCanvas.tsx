import {
  Canvas,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  rect,
  useImage,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { DEFAULT_EDIT_PARAMETERS, type EditParameters } from '@/domain/studio/EditProject';
import { buildColorMatrix } from '@/domain/studio/FilterPresets';

interface SkiaPhotoCanvasProps {
  readonly uri: string;
  readonly params: EditParameters;
  readonly width: number;
  readonly height: number;
  readonly showOriginal?: boolean;
}

export function SkiaPhotoCanvas({
  uri,
  params,
  width,
  height,
  showOriginal = false,
}: SkiaPhotoCanvasProps) {
  const image = useImage(uri);
  const activeParams = showOriginal ? DEFAULT_EDIT_PARAMETERS : params;

  const matrix = useMemo(() => buildColorMatrix(activeParams), [activeParams]);

  if (!image || width <= 0 || height <= 0) {
    return <View style={[styles.placeholder, { width, height }]} />;
  }

  const imgW = image.width();
  const imgH = image.height();
  const crop = activeParams.cropRect;
  const srcX = crop.x * imgW;
  const srcY = crop.y * imgH;
  const srcW = Math.max(1, crop.width * imgW);
  const srcH = Math.max(1, crop.height * imgH);

  const isRotatedOdd = activeParams.rotationDegrees === 90 || activeParams.rotationDegrees === 270;
  const effectiveW = isRotatedOdd ? srcH : srcW;
  const effectiveH = isRotatedOdd ? srcW : srcH;

  const scale = Math.min(width / effectiveW, height / effectiveH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;

  const cx = width / 2;
  const cy = height / 2;
  const rad = (activeParams.rotationDegrees * Math.PI) / 180;

  return (
    <Canvas style={{ width, height }}>
      <Group
        transform={[
          { translateX: cx },
          { translateY: cy },
          { rotate: rad },
          { translateX: -drawW / 2 },
          { translateY: -drawH / 2 },
        ]}
        clip={rect(0, 0, drawW, drawH)}
      >
        <SkiaImage
          image={image}
          x={(-srcX / srcW) * drawW}
          y={(-srcY / srcH) * drawH}
          width={(imgW / srcW) * drawW}
          height={(imgH / srcH) * drawH}
          fit="fill"
        >
          <ColorMatrix matrix={matrix} />
        </SkiaImage>
      </Group>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: 'transparent',
  },
});
