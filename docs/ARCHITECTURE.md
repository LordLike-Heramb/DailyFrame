# Architecture

## 1. Architectural style

Use a feature-oriented React Native application with a small domain layer and explicit adapters for platform capabilities. The app is local-first. SQLite stores structured metadata; app-managed files store media. Do not put binary media in SQLite.

```text
Presentation (Expo Router screens, components, view models)
                    |
              Use cases
                    |
       Domain rules / entities
                    |
     Repository interfaces (ports)
          /         |          \
   SQLite store  Media store  Platform adapters
                 Camera / Notifications / Share
                 Image processing / Video export
```

## 2. Suggested source layout

```text
src/
  app/                    # Expo Router route groups and layouts
  features/
    collections/
    calendar/
    photos/
    camera/
    albums/
    collage/
    video-memories/
    reminders/
    settings/
    backup/
    profile/
  domain/
    entities/
    value-objects/
    policies/
    errors/
  data/
    database/
      migrations/
      repositories/
    media/
    backup/
  platform/
    camera/
    notifications/
    media-processing/
    video/
    sharing/
    biometrics/
  design-system/
    components/
    tokens/
  shared/
    hooks/
    utils/
    types/
```

Avoid creating empty folders for hypothetical future features. Introduce modules when the first vertical slice needs them.

## 3. Data model (logical)

### Collection
- id (UUID)
- name
- collectionType (`monthly | yearly | custom`)
- startDate, endDate (nullable for open-ended)
- timezoneId
- coverPhotoId (nullable)
- appearanceJson (validated, versioned)
- reminderEnabled, reminderLocalTime
- createdAt, updatedAt, archivedAt

### Photo
- id (UUID)
- collectionId
- originalAssetId
- assignedLocalDate (`YYYY-MM-DD` in collection timezone)
- capturedAtUtc (nullable)
- captureTimezoneOffsetMinutes (nullable)
- importSource (`camera | gallery | restore`)
- originalFilename (optional; private)
- width, height, orientation
- createdAt, updatedAt
- checksum (optional but recommended)

### MediaAsset
- id, relativePath, mediaType, role (`original | thumbnail | edited | collage | video | proxy`)
- mimeType, byteSize, checksum, width, height, durationMs
- createdAt, lastVerifiedAt

### Album / AlbumPhoto
Albums reference Photo IDs. Use a join table with position and addedAt. Photos may belong to multiple albums.

### VideoProject / VideoProjectPhoto
- project id, collection id, type (`chronological | highlights | monthly | yearly`)
- rangeStart, rangeEnd, styleId, durationPolicy, outputSettings
- status (`draft | queued | rendering | completed | failed | cancelled`)
- outputAssetId, progress, errorCode, createdAt, updatedAt
- per-project photo inclusion/exclusion and ordering
- record the algorithm/version used for automatic selection

### CollageProject / CollageItem
Persist editable composition state: source photo ID, crop, transform, z-index, frame/layout, canvas ratio, background, text/stickers if supported. Do not persist only a flattened image.

### Reminder
One active daily reminder per collection. Store local time and last scheduled state. The operating system owns scheduled notification identifiers.

### Schema rules
- Add migrations for every schema change.
- Foreign keys enabled.
- Use indexes for collection/date, collection/captured timestamp, album ordering, and video-project membership.
- Use transactions for multi-row domain operations.
- Validate JSON fields at read/write boundaries.
- Do not store arbitrary absolute filesystem paths in user-facing models.

## 4. Date policy

The collection has an explicit timezone ID. The assigned date is a date-only value in that timezone, not a UTC timestamp. Capture time is an instant (UTC) plus optional original offset/metadata.

On import:
1. Read metadata if available.
2. Ask/confirm assigned date when ambiguity exists.
3. Default to a safe, documented rule; do not silently use a timezone-shifted UTC date.
4. Reject assigned date later than today's date in the collection timezone.
5. Copy media to app-managed storage and verify copy before committing database reference.
6. Roll back or reconcile orphan files if the DB transaction fails.

On timezone change, do not silently rewrite historic assigned dates. The collection timezone change policy must be explicit and tested.

## 5. Media storage

- Store originals in app-private media storage, grouped by opaque IDs rather than raw user names.
- Generate small thumbnails and optional preview proxies.
- Store relative paths and checksums in MediaAsset.
- Write to temporary path, flush/close, verify, then atomically rename where supported.
- Database row and filesystem operation cannot share one transaction; implement a recoverable state machine and startup reconciliation.
- Never use an image's original filename as a trusted path.
- Keep temporary render assets in a dedicated cache directory and clean stale files.

## 6. Video pipeline

Separate **selection/planning** from **rendering**.

1. Query eligible photos by date and collection.
2. Apply per-project exclusions.
3. For chronological mode, include every eligible photo in deterministic order.
4. For highlights, score candidate quality and diversity. Keep score explanations.
5. Build a platform-neutral timeline manifest: assets, durations, transforms, transitions, title cards, soundtrack reference, output profile.
6. Platform renderer consumes the manifest:
   - Android: Media3 Transformer / native media APIs.
   - iOS: AVFoundation.
7. Export to a temporary output, validate readability/duration, then register as MediaAsset.
8. Update project state and clean temporary files.

No renderer may query or mutate collection state directly. The timeline manifest is the contract.

## 7. Camera and AR

- VisionCamera V5 adapter handles device discovery, capture, and supported controls.
- Do not expose a control unless the device reports support.
- Frame processing is optional and isolated from normal capture.
- Face tracking and lens rendering are separate interfaces.
- MediaPipe is a candidate face-landmark engine, not a drop-in cross-platform Expo package.
- AR assets are optional downloadable/imported local packs only if a future approved mechanism exists; no network requirement for base app. Initial release should ship with a very small set of original/simple effects.
- If tracking drops frames or overheats, disable the effect gracefully.

## 8. Backup/restore

Backup archive contains a manifest, schema version, database snapshot, media files, and checksums. Restore first validates archive and free space, stages content, then applies database/media changes with rollback/recovery strategy. Never overwrite existing content without explicit choice.

## 9. Background work

Use platform-supported scheduling only for best-effort work. The app must recover queued tasks when foregrounded. Persist task state and make jobs idempotent. Do not assume arbitrary long-running work after app termination.

## 10. Security and privacy boundaries

- No network permissions beyond those required by platform/runtime unless explicitly justified.
- No cloud SDKs, analytics, ads, remote logging, or user accounts in baseline.
- App lock is a UI/data-access gate, not encryption by itself.
- Evaluate platform file protection and database/media encryption as a separate security decision.
- Explicit exports should show destination and contents before handoff.

## Backup and Restore Architecture (Phase 7)

- **Format**: Versioned ZIP Store (method 0) archive (`.dfbackup`), `formatVersion: 1`.
- **Contents**: `manifest.json` (version, appVersion, schemaVersion, counts, SHA-256 inventory), `database/snapshot.json` (transactional export of all 8 SQLite tables), and `media/{originals,edited,collages,videos}/...`.
- **Encryption**: Unencrypted local ZIP archive. Custom cryptography is avoided; users are warned in Settings to store backups in a trusted location.
- **Safety**: Path traversal validation (`isValidArchiveEntryPath`, `isValidRelativeMediaPath`), SHA-256 verification, isolated staging directory, and transactional DB replacement.
