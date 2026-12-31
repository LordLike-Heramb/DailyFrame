# Testing strategy

## Test layers

1. **Unit tests:** date rules, sorting, streak calculation, highlight scoring, duration policy, state transitions, validation.
2. **Repository/integration tests:** SQLite migrations, transactions, media file operations, checksum verification, reconciliation.
3. **Component tests:** calendar states, date picker constraints, permission prompts, exclusion toggles, progress/cancel UI.
4. **End-to-end tests:** create collection, import/capture, calendar browse, album, collage export, video export, backup/restore.
5. **Native/device tests:** camera lifecycle, orientation, media codecs, notifications, low storage, background/foreground transitions.
6. **Manual exploratory tests:** permission revocation, process kill, OS upgrade, timezone changes, device rotation, large libraries.

## Mandatory invariants

- No future assigned date can be committed, even by direct repository/use-case call.
- Capture timestamp and assigned date remain independent.
- Multiple photos per day are supported.
- Ordering is deterministic.
- Original asset checksum remains unchanged after edit/collage/video operations.
- Exclusion from one video does not hide photo from calendar or another project.
- Restore cannot silently overwrite existing content.
- Every database media reference resolves to a valid asset or is surfaced as recoverable corruption.
- Cancellation leaves no final-looking partial export.
- Offline core workflows make no network request.

## Test fixtures

Create synthetic fixture sets:
- 0 photos, 1 photo, multiple same-day photos.
- 31, 100, 365, 1,000, and 5,000 photos.
- Missing/invalid EXIF, rotated images, huge panoramas, duplicate images.
- Dates near midnight, leap day, month/year boundaries, DST transitions, timezone changes.
- Low-storage and interrupted copy/export.
- Unsupported camera controls and camera permission denied.
- Corrupt and older-version backup archives.

Do not commit real personal photos. Generate synthetic fixtures.

## Physical-device matrix

At minimum:
- One mid-range Android phone representative of constrained memory/thermal performance.
- One newer Android device for high-resolution capture/export.
- iOS simulator for UI/domain checks and a physical iPhone before release.
- Test multiple Android OS/API levels where practical.

## Release gates

- `expo-doctor` clean or every warning documented.
- Typecheck, lint, unit, integration, and E2E tests pass.
- No known P0/P1 data loss, privacy, or crash defect.
- Camera and media workflows manually verified on physical devices.
- Export tested at 100 and 365+ photos.
- App size, cold start, memory, battery, and thermal data recorded.
- Accessibility audit complete.
- Backup/restore round-trip and upgrade migration tested.
- Third-party notices and privacy disclosure reviewed.

## Backup and Restore Tests (Phase 7)

- `src/data/backup/__tests__/BackupAndRestore.test.ts`: Mocked unit tests covering manifest creation, empty and 50-file libraries, cancellation cleanup, corrupt archive/checksum rejection, insufficient storage, existing-data preservation, and path-traversal security. Real device/filesystem backup and restore verification remains scheduled for physical-device integration testing.
