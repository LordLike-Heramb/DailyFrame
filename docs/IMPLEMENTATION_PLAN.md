# Implementation plan

Build in vertical slices. Do not start with AR or video. A reliable photo library and date model are prerequisites for every advanced feature.

## Phase 0 — Repository and technical validation

Deliver:
- Expo TypeScript scaffold, Expo Router, lint/format/typecheck/test scripts.
- GitHub Actions CI.
- Build matrix and dependency inventory.
- Android and iOS development builds.
- Real-device install smoke test.
- ADRs for database, media storage, date semantics, camera and video renderer.

Exit criteria:
- Clean install/build on Android device and iOS simulator/device where available.
- `expo-doctor`, typecheck, lint and baseline tests pass.
- Native dependency versions recorded.
- No unreviewed permissions or network SDKs.

## Phase 1 — Persistence and media foundation

Deliver:
- SQLite schema and migration runner.
- Collection, Photo, MediaAsset repositories.
- App-private media store, atomic copy/rename helper, checksum utility.
- Startup reconciliation for orphaned files/rows.
- Date-only value object and timezone policy.
- Unit tests for all data invariants.

Exit criteria:
- Capture/import media can survive process termination and app restart.
- No database row points to a missing asset after recovery.
- Future dates are rejected in domain layer, not just UI.

## Phase 2 — Collections and navigation

Deliver:
- Home collection cards.
- Create/edit/archive/delete flows.
- Collection appearance settings.
- Empty/loading/error states.
- Basic profile totals.

Exit criteria:
- Multiple collections work and persist.
- Deletion semantics are explicit and tested.

## Phase 3 — Photo import and camera

Deliver:
- Gallery import for one/multiple images.
- Date assignment flow with future-date rejection.
- VisionCamera V5 capture spike integrated behind CameraProvider.
- Rear default, front switch, permission handling, supported controls.
- Original/thumbnail generation and chronological ordering.

Exit criteria:
- Test on physical Android device; test iOS when available.
- Import large images without JS memory spikes.
- Interrupted import leaves no corrupt records.
- EXIF and assigned date remain distinct.

## Phase 4 — Calendar and albums

Deliver:
- Month calendar and year overview.
- Day detail with multiple photos.
- Missed-day indicators.
- Ordinary albums and many-to-many photo membership.
- Streak and documented-day calculations.

Exit criteria:
- 1,000+ photo dataset remains responsive.
- Timezone and daylight-saving tests pass.

## Phase 5 — Editing and collage

Deliver:
- Non-destructive edits and derived asset model.
- Basic filters/crop/rotation.
- Collage project model and Skia renderer.
- Layout templates, transforms, high-resolution export.

Exit criteria:
- Original checksums unchanged after editing/collage.
- Export verified on physical device and image dimensions checked.

## Phase 6 — Video engine

First deliver a renderer spike before building polished UI:
- Timeline manifest schema.
- 10, 100, 365+ image stress fixtures.
- Android Media3 renderer and iOS AVFoundation renderer spike.
- Compare Project Yoked candidate against native implementation.
- Export cancellation, progress, low-storage and recovery.

Then deliver:
- Chronological video.
- Highlight selection with transparent scores and per-project exclusions.
- Titles/date cards, pan/zoom, transitions, soundtrack with licensed assets.
- Monthly and yearly recap flows.
- Share/export via OS share sheet.

Exit criteria:
- Correct image ordering and inclusion.
- No source modification.
- Output file validates and plays on target devices.
- Memory remains bounded; no full-resolution batch decode.
- Failed/cancelled exports recover cleanly.

## Phase 7 — Reminders, settings, privacy

Deliver:
- Local daily reminder per collection.
- Curated local message templates.
- Theme/appearance settings.
- Optional app lock.
- Permission and privacy settings screens.

Exit criteria:
- Notifications reschedule after time/timezone/settings changes.
- No network dependency.

## Phase 8 — Backup, restore and release hardening

Deliver:
- Versioned backup archive, checksums and manifest.
- Restore validation, merge/replace choices.
- Data migration and recovery tests.
- Accessibility, performance, battery, binary size and security reviews.
- Store listing assets and privacy disclosures.

Exit criteria:
- Backup/restore round-trip passes on real devices.
- No known data-loss defects.
- Release build tested from clean install and upgrade path.
- Third-party notices and privacy declarations complete.

## Scope control

If a phase is blocked, do not build a fake UI to simulate completion. Record the blocker, reduce scope, or replace the dependency through an ADR. AR lenses are optional and must not delay core diary functionality.
