import * as Crypto from 'expo-crypto';

export type CollectionId = string & { readonly __brand: 'CollectionId' };
export type PhotoId = string & { readonly __brand: 'PhotoId' };
export type MediaAssetId = string & { readonly __brand: 'MediaAssetId' };

export function generateId(): string {
  return Crypto.randomUUID();
}

export function asCollectionId(id: string): CollectionId {
  return id as CollectionId;
}

export function asPhotoId(id: string): PhotoId {
  return id as PhotoId;
}

export function asMediaAssetId(id: string): MediaAssetId {
  return id as MediaAssetId;
}
