# Requirements index

The canonical functional requirements are in `PRD.md`. This file exists as a quick index for agents and reviewers.

## Product invariants
- Offline core.
- No account/backend required.
- Private by default.
- No automatic upload.
- No future assigned dates.
- Capture timestamp and assigned date remain separate.
- Multiple photos per day.
- Original assets immutable.
- Video exclusions scoped to one project.
- Both chronological and highlight video modes.
- One daily local reminder per collection.
- Explicit export/share only.
- No mandatory paid service.

## Engineering requirements
- TypeScript strict mode.
- SQLite metadata + file-based media.
- Versioned migrations.
- Recoverable media writes and restore.
- Bounded memory and background work.
- Physical-device validation for native media.
- Dependency/license review.
- Accessible UI and reduced-motion support.
