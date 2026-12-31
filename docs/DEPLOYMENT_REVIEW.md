# Deployment and release review

This checklist is a release gate, not a promise that the app is ready for stores.

## Build reproducibility
- [ ] Expo SDK, React Native, Node, Java, Gradle, Kotlin, Xcode, CocoaPods versions recorded.
- [ ] Lockfile committed; clean CI build succeeds.
- [ ] Android release AAB generated and tested.
- [ ] iOS archive generated and tested where available.
- [ ] No debug-only code, test credentials, or development endpoints in release.
- [ ] Signing credentials stored outside repository.

## Privacy and permissions
- [ ] Camera permission rationale is clear.
- [ ] Photo/library access is least-privilege and compatible with current OS permission model.
- [ ] Microphone permission requested only if a user chooses to record audio or a video feature needs it.
- [ ] No automatic upload, analytics, ads, or unexplained network traffic.
- [ ] App privacy disclosures match actual SDK behavior.
- [ ] Logs redact user media metadata and file paths.

## Media and storage
- [ ] Low-storage capture/import/export behavior tested.
- [ ] Temporary files cleaned after success/failure/cancel.
- [ ] Backup/restore verified.
- [ ] Original files are not modified.
- [ ] Exported video is playable in common Android/iOS players.
- [ ] Share sheet handoff tested.

## Performance
- [ ] Calendar tested with 1,000+ items.
- [ ] 365+ image video export benchmarked.
- [ ] Memory and thermal behavior recorded.
- [ ] App binary size compared to agreed baseline.
- [ ] Optional models/assets excluded unless approved.

## Store readiness
- [ ] App name, icon, screenshots, description, age rating.
- [ ] Privacy policy and support contact prepared if required by store.
- [ ] Data safety / App Privacy forms accurate.
- [ ] Copyright/attribution and third-party notices complete.
- [ ] Crash reporting, if any, reviewed for privacy and opt-in policy.
- [ ] Versioning and migration behavior documented.

## Go/no-go
A release is blocked by any unresolved data-loss, privacy leak, broken restore, or reproducible crash in a core workflow. Document known non-blocking issues and mitigation.
