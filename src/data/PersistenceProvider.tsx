import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { Text, View } from 'react-native';
import { initializeDatabase } from './database/client';
import { CollectionRepository } from './database/repositories/CollectionRepository';
import { PhotoRepository } from './database/repositories/PhotoRepository';
import { PhotoImportService } from './media/PhotoImportService';
import { PhotoStorage } from './media/PhotoStorage';
import { ReconciliationService, type ReconciliationReport } from './media/ReconciliationService';
import { CollageProjectRepository } from './studio/CollageProjectRepository';
import { EditProjectRepository } from './studio/EditProjectRepository';
import { VideoProjectRepository } from './studio/VideoProjectRepository';

export interface PersistenceContextValue {
  readonly isReady: boolean;
  readonly initError: string | null;
  readonly reconciliationReport: ReconciliationReport | null;
  readonly collectionRepo: CollectionRepository;
  readonly photoRepo: PhotoRepository;
  readonly photoStorage: PhotoStorage;
  readonly photoImportService: PhotoImportService;
  readonly editProjectRepo: EditProjectRepository;
  readonly collageProjectRepo: CollageProjectRepository;
  readonly videoProjectRepo: VideoProjectRepository;
}

const PersistenceContext = createContext<PersistenceContextValue | null>(null);

export function PersistenceProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<PersistenceContextValue | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const db = await initializeDatabase();
        const collectionRepo = new CollectionRepository(db);
        const photoRepo = new PhotoRepository(db);
        const photoStorage = new PhotoStorage();
        const photoImportService = new PhotoImportService(db, photoRepo, photoStorage);
        const reconciliationService = new ReconciliationService(photoRepo, photoStorage);
        const editProjectRepo = new EditProjectRepository(db);
        const collageProjectRepo = new CollageProjectRepository(db);
        const videoProjectRepo = new VideoProjectRepository(db);

        if (cancelled) return;

        const baseValue: PersistenceContextValue = {
          isReady: true,
          initError: null,
          reconciliationReport: null,
          collectionRepo,
          photoRepo,
          photoStorage,
          photoImportService,
          editProjectRepo,
          collageProjectRepo,
          videoProjectRepo,
        };
        setValue(baseValue);

        // Run reconciliation asynchronously so it does not block initial UI render
        const report = await reconciliationService.reconcile();
        if (!cancelled) {
          setValue({ ...baseValue, reconciliationReport: report });
        }
      } catch (error) {
        if (!cancelled) {
          setInitError(error instanceof Error ? error.message : 'Failed to initialize storage');
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // A database that cannot open must say so, not leave the screens empty.
  if (initError && !value) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#111315' }}>
        <Text selectable style={{ color: '#fff' }}>
          DailyFrame could not open its storage.{'\n\n'}
          {initError}
        </Text>
      </View>
    );
  }

  return (
    <PersistenceContext.Provider
      value={
        value ?? {
          isReady: false,
          initError,
          reconciliationReport: null,
          collectionRepo: null as unknown as CollectionRepository,
          photoRepo: null as unknown as PhotoRepository,
          photoStorage: null as unknown as PhotoStorage,
          photoImportService: null as unknown as PhotoImportService,
          editProjectRepo: null as unknown as EditProjectRepository,
          collageProjectRepo: null as unknown as CollageProjectRepository,
          videoProjectRepo: null as unknown as VideoProjectRepository,
        }
      }
    >
      {children}
    </PersistenceContext.Provider>
  );
}

export function usePersistence(): PersistenceContextValue {
  const ctx = useContext(PersistenceContext);
  if (!ctx) {
    throw new Error('usePersistence must be used within a PersistenceProvider');
  }
  return ctx;
}
