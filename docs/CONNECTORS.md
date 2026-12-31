# External sources, connectors, and network policy

## Baseline policy

DailyFrame does not need external connectors for its core features. It is a local photo library. No cloud account, remote database, photo API, social API, analytics provider, or AI inference endpoint is approved by default.

## Allowed user-initiated external handoffs

- OS share sheet for an exported photo, collage, backup, or video.
- OS document picker for explicit backup import/export.
- User-selected destination apps such as WhatsApp or Instagram, subject to their own capabilities and format limits.

These are local platform handoffs, not background connectors.

## Not approved without a product/security decision

- Google Photos, iCloud, Dropbox, Drive, OneDrive or other cloud backup/sync.
- Instagram/Meta publishing APIs.
- WhatsApp messaging APIs.
- Cloud image/video processing.
- Remote AI/LLM or vision APIs.
- Analytics, ads, attribution, crash reporting that uploads identifiers/content.
- Any service that receives original images or EXIF metadata.

## If an external source is proposed

An ADR must specify:
1. User value and why local APIs cannot satisfy it.
2. Exact data sent and received.
3. Whether photos, EXIF, filenames, location or identifiers leave device.
4. User consent, revoke/disconnect and deletion behavior.
5. Offline fallback.
6. Provider cost, rate limits, terms and account requirements.
7. Security model and retention.
8. Legal/privacy review and store disclosure impact.

## Network permission audit

At release, inspect manifest entitlements and runtime network behavior. The presence of internet permission is not proof of data upload, but unexplained network requests are a release blocker.
