# Product requirements document

**Status:** Baseline specification. Changes require a decision record.  
**Platforms:** Android and iOS.  
**Connectivity:** Core workflows must work offline.

## 1. Collections

- **COL-01** The user can create, rename, archive, and delete multiple collections.
- **COL-02** A collection has a name, cover photo, creation date, appearance settings, and photo count.
- **COL-03** Supported collection modes include monthly, yearly, and custom date range.
- **COL-04** A yearly collection can show month sections and generate monthly recaps for completed months.
- **COL-05** Deleting a collection must explain whether associated media will be deleted or retained in the library; no silent destructive cascade.
- **COL-06** Collection cards show title, cover, photo count, and a concise progress/missed-day indicator.

## 2. Photos and dates

- **PHO-01** The user can capture a photo using the rear camera by default and switch to the front camera.
- **PHO-02** The user can import one or more existing images from the device gallery.
- **PHO-03** A photo may be assigned only to today or a past date in the collection's configured calendar timezone.
- **PHO-04** Future dates are read-only; the UI must disable capture/import assignment to future dates.
- **PHO-05** Store capture timestamp, assigned local date, timezone context, source, and import metadata separately.
- **PHO-06** Multiple photos may exist on one collection day.
- **PHO-07** Photos are ordered by capture timestamp ascending, then stable ID as tie-breaker.
- **PHO-08** A photo may be replaced only after explicit confirmation. Replacement must not corrupt the collection if interrupted.
- **PHO-09** Originals are immutable. Edits create derived assets and retain a link to the original.
- **PHO-10** Permission denial and revoked media permissions must be handled without app crash.
- **PHO-11** Imported files must be copied into app-managed storage when the platform picker grants temporary access only.
- **PHO-12** Duplicate imports should be detected where practical using file metadata and/or content hash, with user-visible handling rather than silent data loss.

## 3. Calendar and progress

- **CAL-01** Each collection has a month calendar with a visual photo indicator/thumbnail for days containing photos.
- **CAL-02** A year view summarizes all months and their photo coverage.
- **CAL-03** A day can contain zero, one, or multiple photos.
- **CAL-04** Past missed days are distinguishable from future dates.
- **CAL-05** Current/future day state is computed using the collection's timezone policy, not string comparisons on UTC timestamps.
- **CAL-06** Statistics include total photos, current streak, longest streak, and total days documented.
- **CAL-07** Streak calculation rules must be documented and tested, including multiple collections and timezone changes.

## 4. Reminders

- **REM-01** A user can enable one daily reminder per collection.
- **REM-02** The user can set a local reminder time for each collection.
- **REM-03** Reminder text is selected from curated, locally bundled message templates based on date/month/season; no network is required.
- **REM-04** Notification action opens the collection camera or import flow.
- **REM-05** Upcoming dates are read-only and show a predefined message, not an input form.
- **REM-06** Permission denial, timezone change, daylight-saving changes, app update, and rescheduling must be handled.
- **REM-07** Notifications are local. No push-notification backend.

## 5. Camera and editing

- **CAM-01** Camera defaults to rear lens; front/rear switching is available.
- **CAM-02** Where supported, expose aspect ratio, flash, zoom, focus, exposure, and resolution controls.
- **CAM-03** Device capability checks determine which controls appear; do not promise unsupported hardware features.
- **CAM-04** Filters and overlays are non-destructive.
- **CAM-05** AR lenses are optional and must be on-device, free for production use, and reviewed for binary/model size.
- **CAM-06** Camera preview and capture must be tested on physical devices.
- **CAM-07** If AR tracking is unavailable or too expensive on a device, normal capture remains fully functional.

## 6. Albums and collage

- **ALB-01** User can create, rename, reorder, and delete ordinary albums.
- **ALB-02** Albums can contain references to photos without duplicating originals.
- **ALB-03** A photo can belong to multiple albums.
- **COLL-01** User can create a collage from selected photos using predefined and adjustable layouts.
- **COLL-02** User can move, scale, crop, reorder, and replace photos in a collage.
- **COLL-03** Collage editing state is saved as project data; flatten only on export.
- **COLL-04** Collage export does not modify source photos.
- **COLL-05** Export supports high-resolution output within device memory limits.

## 7. Video memories

- **VID-01** User can generate a full chronological video containing all eligible photos in the selected range.
- **VID-02** User can generate an automatic highlight video that selects a subset.
- **VID-03** Both on-demand and automatic generation are supported. Automatic generation is scheduled/triggered only when the app is able to run; never promise unrestricted background execution.
- **VID-04** A completed month in a yearly collection can produce a monthly recap.
- **VID-05** A completed year can produce an annual recap.
- **VID-06** Video duration is determined from eligible photo count and a documented timing policy, with user-selectable duration presets where feasible.
- **VID-07** Video styles may include pan/zoom, transitions, date/title cards, and optional licensed music.
- **VID-08** Highlight selection uses explainable local scoring such as sharpness, exposure, duplicate similarity, face/subject presence where available, and temporal diversity.
- **VID-09** User can exclude/include photos for a particular video project.
- **VID-10** Exclusion does not remove a photo from the calendar or other video projects.
- **VID-11** Generated video is stored separately and can be previewed, downloaded/exported, and shared through the OS share sheet.
- **VID-12** Export must show progress, support cancellation, clean temporary files, and recover from failure.
- **VID-13** Do not promise Instagram-specific direct publishing; use an exported file and the platform share sheet. Destination app availability/format rules are outside DailyFrame's control.
- **VID-14** Original image quality should be preserved as far as practical; video encoding necessarily involves a chosen output resolution/codec/bitrate.

## 8. Privacy, backup, and settings

- **PRI-01** App content is private by default.
- **PRI-02** No photo or metadata upload occurs without an explicit user-initiated export/transfer action.
- **PRI-03** No account is required for core features.
- **PRI-04** No advertising or analytics SDK is included by default.
- **PRI-05** App lock is optional and uses platform-supported authentication where possible.
- **BAK-01** User can create an offline backup containing database and media.
- **BAK-02** Restore validates archive integrity and schema version before applying changes.
- **BAK-03** Restore offers a clear merge/replace strategy; never silently overwrite existing user data.
- **BAK-04** Backup/restore handles insufficient storage, interruption, corrupt archives, and app version mismatch.
- **SET-01** User can customize collection appearance and app theme.
- **SET-02** App remains usable if optional advanced feature assets are absent.

## 9. Non-functional requirements

- **NFR-01 Reliability:** no known data-loss bugs in release candidate.
- **NFR-02 Performance:** calendar and collection lists use thumbnails and pagination/virtualization.
- **NFR-03 Memory:** do not decode a full collection at full resolution simultaneously.
- **NFR-04 Accessibility:** dynamic text, screen-reader labels, contrast, touch targets, reduced motion.
- **NFR-05 Privacy:** redact user content and paths from logs and crash reports.
- **NFR-06 Offline:** all core domain operations work with network disabled.
- **NFR-07 Maintainability:** typed domain boundaries, migrations, documented native adapters.
- **NFR-08 App size:** establish a baseline and budget before adding optional models/assets.
- **NFR-09 Localization-ready:** all user-facing strings externalized, English first.
- **NFR-10 Battery:** avoid continuous background scanning or frame processing when not needed.

## Acceptance rule

A requirement is complete only when its acceptance criteria are implemented, automated tests pass where applicable, manual device checks are recorded, and failure paths are covered. A mock screen is not a completed feature.
