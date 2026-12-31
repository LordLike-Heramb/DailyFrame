# Product definition

## Vision

DailyFrame helps a person build a visual record of life through dated photo collections, flexible albums, and polished videos made from their own photographs—without surrendering their library to a cloud service.

## Target user and primary job

A person who wants to consistently document days, revisit memories by date, organize photos into meaningful collections, and create shareable recaps with minimal manual editing.

## Core experience

1. Create a collection (for example, a year, a trip, a personal challenge, or a named period).
2. Choose a title, cover image, and appearance.
3. Add photographs by taking a photo or importing an existing one for today or a past date.
4. Browse the collection by month, year, calendar day, and chronological photo stream.
5. Receive one optional local reminder per collection per day.
6. Generate a complete chronological video or an automatic highlight video.
7. Create collages and ordinary albums without changing originals.
8. Export selected photos, collages, backups, and videos explicitly.

## Product principles

- Offline-first, private by default, and usable without an account.
- Originals are immutable.
- User control takes priority over automated selection.
- Clear date semantics and predictable ordering.
- High visual quality without sacrificing reliability.
- Optional advanced features must not compromise the basic photo diary.

## Scope

### In scope

- Multiple named collections with cover, photo count, and appearance.
- Monthly/yearly/custom collection views and ordinary albums.
- Calendar with multiple photos per day.
- Camera capture using rear camera by default, front camera available.
- Gallery import for today/past dates only.
- Capture timestamp and assigned collection date stored separately.
- Missed-day indicators and profile statistics.
- One configurable daily local reminder per collection.
- Photo replacement with confirmation.
- Non-destructive basic photo adjustments and filters.
- Optional AR lens experiments, subject to licensing, device support, and size constraints.
- Collage projects with editable layouts and high-resolution export.
- Full chronological and automatic highlight videos.
- Monthly recap videos within a year collection and annual recap after year completion.
- Per-video exclusion lists that do not affect calendar visibility.
- Download/export and explicit system sharing.
- Local backup and restore.
- Optional app lock.

### Not in scope for initial release

- Cloud sync, public profiles, social feed, comments, likes, or follower system.
- Automatic uploads or server-side photo processing.
- Required subscription, paid SDK, or in-app purchase.
- AI-generated images, captions, or music.
- Automatic posting to Instagram, WhatsApp, or other services.
- Multi-user collaboration.
- Desktop/web application.
- Guaranteed background processing when the OS terminates the app.

## Definitions

- **Collection:** dated grouping of photos with its own calendar, appearance, reminder, and video projects.
- **Assigned date:** local calendar date on which the user wants a photo to appear in a collection.
- **Capture timestamp:** timestamp recorded by the camera or read from media metadata.
- **Album:** user-curated grouping of photos that is not constrained to a calendar.
- **Original:** imported or captured source file retained without destructive editing.
- **Derived asset:** thumbnail, edited copy, collage export, proxy, or video generated from originals.
- **Video project:** configuration and generated output for one video type and collection/time range.
- **Chronological video:** includes every eligible photo in deterministic chronological order.
- **Highlight video:** automatically selects a subset using transparent, adjustable heuristics.
- **Excluded photo:** omitted from one specific video project, not deleted or hidden from the collection.

## Success measures

Do not use vanity metrics. Measure locally and privately where possible:
- Successful capture/import rate.
- Data integrity after app restart and upgrade.
- Calendar load time with 1,000+ photos.
- Export completion rate and recoverability.
- Crash-free sessions during camera and export workflows.
- Battery, memory, and app-size impact on mid-range Android.
- User ability to understand and control date assignment and video exclusions.

No analytics SDK is approved. Initial validation can use manual test reports and opt-in diagnostic bundles with private content excluded.
