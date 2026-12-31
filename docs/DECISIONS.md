# Decision log

This is a summary index. Detailed records belong in `docs/adr/`.

## Accepted product decisions

| ID | Decision | Rationale |
|---|---|---|
| D-001 | Offline-first; no backend for core | Privacy, zero operating cost, reliability |
| D-002 | Private by default; explicit export/share only | User control |
| D-003 | No paid SDK as a required feature | Free product requirement |
| D-004 | Expo + React Native + TypeScript | Cross-platform product direction |
| D-005 | Custom development builds for native features | Camera/media native dependencies |
| D-006 | Original photos immutable | Data safety |
| D-007 | Assigned date distinct from capture timestamp | Correct calendar semantics |
| D-008 | No future photo assignments | Product rule |
| D-009 | Multiple photos per day | Product requirement |
| D-010 | Both chronological and highlight videos | Product requirement |
| D-011 | Per-video exclusions are scoped | Calendar/library integrity |
| D-012 | Ordinary albums and collections coexist | Different organization needs |
| D-013 | Local daily reminder per collection | Offline reminders |
| D-014 | Export via system share sheet | Avoid unsupported direct social publishing |
| D-015 | Advanced AR optional and size-gated | Protect core app and binary size |

## Technical decisions awaiting ADR validation

- SQLite adapter and migration tooling.
- Media file layout and encryption/file protection.
- Exact Expo SDK and dependency versions.
- VisionCamera V5 native integration.
- Face-landmark engine and iOS parity.
- Video renderer and native bridge strategy.
- Collage renderer/export pipeline.
- Backup archive format and restore conflict policy.
- App lock and data-at-rest protection.

Never treat a candidate library as accepted until its ADR and proof-of-concept gates are complete.
