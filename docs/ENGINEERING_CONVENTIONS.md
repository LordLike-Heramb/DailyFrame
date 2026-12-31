# Engineering conventions

## Language and types
- TypeScript strict mode.
- Avoid `any`; use `unknown` at untrusted boundaries and validate it.
- Use discriminated unions for state machines and result types.
- Use branded/value-object types for IDs and date-only values where useful.
- Keep API/domain types separate from SQLite row types.

## Naming
- Components: `PascalCase.tsx`.
- Hooks: `useSomething.ts`.
- Domain functions: descriptive verbs (`assignPhotoToDate`, `buildVideoTimeline`).
- Constants: `UPPER_SNAKE_CASE` only for true constants.
- Files and folders: follow existing feature-local convention; avoid inconsistent aliases.

## Structure
- UI components render state and dispatch actions; they do not own persistence rules.
- Domain policies are pure and testable.
- Repositories hide SQLite and filesystem details.
- Native capabilities are accessed through adapters.
- Avoid a global service locator and circular imports.
- Keep feature modules cohesive; do not create generic frameworks without a demonstrated need.

## Error handling
- Use typed error categories for expected failures (permission denied, unsupported device, insufficient storage, corrupt media, cancelled).
- Never silently swallow errors.
- UI messages should be actionable and non-technical.
- Logs must not include photo content, raw EXIF, personal filenames, or absolute private paths.

## State
- Persist durable state in the database/filesystem.
- Keep ephemeral screen state local.
- Avoid duplicating derived values in state.
- Model long-running jobs as explicit persisted state machines.

## Database
- Every schema change has a migration.
- Use transactions for multi-row changes.
- Enable foreign keys.
- Add indexes based on measured query patterns.
- Never perform schema changes on app startup without a versioned migration.
- Never store binary image/video content in SQLite.

## Media
- Originals are immutable.
- Derived assets include provenance and source IDs.
- Use temporary files and atomic promotion where possible.
- Limit concurrent decode/render work.
- Always release native resources.
- Use checksums for integrity-sensitive operations.

## UI
- Use design tokens; no arbitrary hex values, spacing, or font sizes in feature components.
- Provide loading, empty, error, permission-denied and disabled states.
- Support large text, screen readers, reduced motion and sufficient contrast.
- Avoid decorative animation that blocks primary actions.

## Git
- Use short imperative commit messages, e.g. `feat(calendar): add month grid`.
- One logical change per commit.
- Do not commit secrets, local media, build outputs, signing keys, or generated user content.
- Keep lockfile changes with dependency changes.
