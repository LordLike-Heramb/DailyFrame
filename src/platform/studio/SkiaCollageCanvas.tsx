import {
  Canvas,
  Group,
  Image as SkiaImage,
  Rect,
  rect,
  useImage,
} from '@shopify/react-native-skia';

import { computeCollageSlotRects, type LayoutRect } from '@/domain/studio/CollageLayoutEngine';
import type { CollageParameters, CollageSlot } from '@/domain/studio/CollageProject';

interface SkiaCollageSlotProps {
  readonly slot: CollageSlot;
  readonly slotRect: LayoutRect;
  readonly uri: string | null;
}

function SkiaCollageSlot({ slot, slotRect, uri }: SkiaCollageSlotProps) {
  const image = useImage(uri);

  if (!uri || !image) {
    return (
      <Rect
        x={slotRect.x}
        y={slotRect.y}
        width={slotRect.width}
        height={slotRect.height}
        color="#E2E0DA"
      />
    );
  }

  const imgW = image.width();
  const imgH = image.height();
  const baseScale = Math.max(slotRect.width / imgW, slotRect.height / imgH);
  const drawW = imgW * baseScale * slot.scale;
  const drawH = imgH * baseScale * slot.scale;

  const maxOffsetX = Math.max(0, (drawW - slotRect.width) / 2);
  const maxOffsetY = Math.max(0, (drawH - slotRect.height) / 2);

  const drawX = slotRect.x + (slotRect.width - drawW) / 2 + slot.offsetX * maxOffsetX;
  const drawY = slotRect.y + (slotRect.height - drawH) / 2 + slot.offsetY * maxOffsetY;

  return (
    <Group clip={rect(slotRect.x, slotRect.y, slotRect.width, slotRect.height)}>
      <SkiaImage image={image} x={drawX} y={drawY} width={drawW} height={drawH} fit="fill" />
    </Group>
  );
}

interface SkiaCollageCanvasProps {
  readonly params: CollageParameters;
  readonly photoUris: Readonly<Record<string, string>>;
  readonly width: number;
  readonly height: number;
}

export function SkiaCollageCanvas({
  params,
  photoUris,
  width,
  height,
}: SkiaCollageCanvasProps) {
  const slotRects = computeCollageSlotRects(
    params.layoutId,
    width,
    height,
    params.borderWidth,
    params.spacing,
  );

  return (
    <Canvas style={{ width, height }}>
      <Rect x={0} y={0} width={width} height={height} color={params.backgroundColor} />
      {slotRects.map((slotRect, index) => {
        const slot = params.slots[index];
        if (!slot) return null;
        const uri = slot.photoId ? (photoUris[slot.photoId] ?? null) : null;
        return <SkiaCollageSlot key={index} slot={slot} slotRect={slotRect} uri={uri} />;
      })}
    </Canvas>
  );
}
