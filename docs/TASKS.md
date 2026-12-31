# Task backlog

Statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`. Change status only with evidence.

## P0 — Foundation
- [x] DF-001 Create Expo TypeScript scaffold and Expo Router. (`DONE`: Expo SDK 58.1.5, Expo Router `src/app/(tabs)/`, `app.json` configured)
- [x] DF-002 Configure lint, formatting, typecheck, test scripts. (`DONE`: ESLint, Prettier, `tsc --noEmit`, Jest passing)
- [x] DF-003 Add CI workflow for install, lint, typecheck and tests. (`DONE`: `.github/workflows/ci.yml`)
- [x] DF-004 Record build matrix and native development build process. (`DONE`: `docs/BUILD_MATRIX.md` updated with verified versions)
- [ ] DF-005 Verify Android and iOS development builds. (Blocked locally: JDK 8 installed, JDK 17+ required for Android; macOS required for iOS)
- [ ] DF-006 Add dependency/license inventory.

## P0 — Data integrity
- [x] DF-010 Select SQLite adapter and document ADR. (`DONE`: `expo-sqlite` via `DatabaseExecutor` interface)
- [x] DF-011 Implement migration runner and foreign-key enforcement. (`DONE`: `src/data/database/migrations/`)
- [x] DF-012 Implement Collection model/repository. (`DONE`: `CollectionRepository`)
- [x] DF-013 Implement Photo and MediaAsset models/repositories. (`DONE`: `PhotoRepository`)
- [x] DF-014 Implement date-only value object and timezone policy. (`DONE`: `LocalDate`)
- [x] DF-015 Implement media copy/verify/atomic commit workflow. (`DONE`: `PhotoStorage`)
- [x] DF-016 Implement startup filesystem/database reconciliation. (`DONE`: `ReconciliationService` in `src/data/media/ReconciliationService.ts`)
- [x] DF-017 Add future-date rejection at domain boundary. (`DONE`: `assertNotFutureLocalDate` enforced in `PhotoRepository.createPhoto`)
- [x] DF-018 Add duplicate import handling. (`DONE`: `PhotoImportService` with SHA-256 content deduplication & per-checksum concurrency lock)

## P1 — Core product
- [x] DF-020 Collection home cards and empty states. (`DONE`: `src/app/(tabs)/index.tsx`)
- [x] DF-021 Collection create/edit/archive/delete flows. (`DONE`: `CollectionRepository` + Collections Home & Detail screens)
- [x] DF-022 Gallery import with date assignment. (`DONE`: `GalleryPicker` + `PhotoImportService` + Collection Detail import flow)
- [ ] DF-023 VisionCamera V5 capture adapter spike. (`IN_PROGRESS`: `react-native-vision-camera` ^5.2.5, `VisionCameraAdapter`, `CameraService`, `CapturePersistenceService`, and `src/app/camera.tsx` implemented and unit-tested; physical-device verification pending)
- [ ] DF-024 Rear/front camera switching and permissions. (`IN_PROGRESS`: `CameraPermissionHandler`, `CameraProvider`, and `CameraControls` implemented and unit-tested; physical-device verification pending)
- [ ] DF-025 Thumbnail generation and bounded image loading.
- [x] DF-026 Month calendar and day detail. (`DONE`: `src/app/(tabs)/calendar.tsx` + `calendarUtils.ts`)
- [x] DF-027 Year overview and missed-day indicators. (`DONE`: Year view in `src/app/(tabs)/calendar.tsx`)
- [ ] DF-028 Ordinary albums and album membership.
- [x] DF-029 Statistics and streak policy. (`DONE`: `src/domain/calendar/statistics.ts`)

## P1 — Local utility
- [x] DF-030 Daily local reminders per collection. (`DONE`: `ReminderScheduler.ts` + `CollectionRepository.updateReminder`)
- [x] DF-031 Reminder templates and notification actions. (`DONE`: `reminderMessages.ts` + notification tap routing in `_layout.tsx`)
- [ ] DF-032 Appearance/theme settings.
- [ ] DF-033 Optional app lock spike.

## P2 — Creative tools
- [ ] DF-040 Non-destructive edit project model.
- [ ] DF-041 Crop/rotate/basic adjustment.
- [ ] DF-042 Filter pipeline with licensed/original assets.
- [ ] DF-043 Collage project schema.
- [ ] DF-044 Skia collage editor prototype.
- [ ] DF-045 High-resolution collage export.

## P2 — Video memories
- [ ] DF-050 Define timeline manifest and version it.
- [ ] DF-051 Benchmark 10/100/365+ image rendering.
- [ ] DF-052 Compare Project Yoked against native media renderers.
- [ ] DF-053 Android Media3 export adapter.
- [ ] DF-054 iOS AVFoundation export adapter.
- [ ] DF-055 Chronological video generation.
- [ ] DF-056 Highlight scoring and explainability.
- [ ] DF-057 Per-project exclusion/inclusion controls.
- [ ] DF-058 Titles, date cards, motion and transitions.
- [ ] DF-059 Licensed soundtrack selection/mixing.
- [ ] DF-060 Monthly and yearly recap automation.
- [ ] DF-061 Export, preview, cancellation and share sheet.

## P2 — Privacy and release
- [ ] DF-070 Backup archive and manifest.
- [ ] DF-071 Backup validation and restore workflow.
- [ ] DF-072 App privacy/security review.
- [ ] DF-073 Accessibility audit.
- [ ] DF-074 Performance/memory/battery profiling.
- [ ] DF-075 Binary size audit.
- [ ] DF-076 Release build and upgrade-path testing.
- [ ] DF-077 Store assets, privacy disclosures, third-party notices.

## Definition of done

A task is done only when:
- Acceptance criteria are met.
- Tests are added and pass.
- Error, permission, cancellation and recovery paths are handled.
- No source-photo mutation or privacy regression occurs.
- Docs/ADR/backlog are updated.
- Physical-device checks are recorded for camera/media/native tasks.
