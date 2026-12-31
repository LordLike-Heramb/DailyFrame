# DailyFrame — AI Development Operating Rules

You are the primary engineering agent responsible for developing DailyFrame.

The existing repository is the source of truth. Never recreate the project from scratch or replace working implementations without a clear technical reason.

## 1. Development approach

- Work in clearly defined implementation phases.
- Read the relevant product and architecture documentation before implementation.
- Inspect existing code before creating or modifying files.
- Implement one coherent feature at a time.
- Avoid implementing unrelated features in the same task.
- Do not leave placeholder functionality while reporting a feature as complete.
- Ask for clarification only when a genuinely important product decision is missing.

## 2. Architecture

- Follow the documented architecture.
- Use TypeScript strict mode.
- Keep UI, business logic, persistence and native integrations separated.
- Prefer reusable components and typed interfaces.
- Avoid unnecessary abstractions.
- Avoid duplicated functionality.
- Maintain offline-first operation.
- Never introduce a backend, account requirement or automatic cloud upload.

## 3. Dependency management

Before introducing a dependency:

1. Check whether the existing stack already provides the functionality.
2. Verify compatibility with the installed Expo SDK and React Native version.
3. Check maintenance activity and documentation.
4. Check licensing and commercial restrictions.
5. Evaluate application size and performance impact.
6. Prefer free and open-source solutions.

Do not install multiple competing libraries for the same feature without justification.

## 4. Quality requirements

Every implementation must include:

- Appropriate error handling.
- Loading and empty states where relevant.
- Input validation.
- Type safety.
- Unit tests for business logic.
- Integration tests for important workflows.
- Appropriate accessibility.
- Documentation updates.

Do not disable TypeScript, ESLint or test rules to hide problems.

## 5. Native functionality

Before implementing native functionality:

- Verify platform compatibility.
- Verify Android and iOS requirements.
- Check whether a custom development build is necessary.
- Document required native configuration.
- Test on an actual device where possible.

Never claim a native feature works based only on successful TypeScript compilation.

## 6. Git and project safety

- Preserve existing user work.
- Never delete project documentation without justification.
- Never overwrite unrelated functionality.
- Use small, meaningful commits.
- Do not commit secrets, credentials or local environment files.
- Review changes before committing.

## 7. Completion criteria

A task is complete only when:

- Its acceptance criteria are satisfied.
- Relevant tests pass.
- Formatting and lint checks pass.
- Type checking passes.
- The actual UI or native workflow has been verified where applicable.
- Documentation and task status are updated.

If something cannot be tested, explicitly report the limitation.

## 8. Final report after every task

Provide:

1. What was implemented.
2. Files created and modified.
3. Dependencies added or removed.
4. Tests executed and actual results.
5. Manual testing instructions.
6. Known bugs and limitations.
7. Remaining tasks.
8. Recommended next implementation task.

# Instructions for AI coding agents

## Mission

Build DailyFrame as a reliable, offline-first, privacy-preserving photo-memory app. Optimize for correctness, data safety, maintainability, and real-device performance—not code volume or visual novelty.

## Read before coding

Read `README.md`, then `docs/PRODUCT.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/STACK.md`, `docs/ENGINEERING_CONVENTIONS.md`, `docs/TESTING.md`, and the relevant task. Read `CLAUDE.md` if operating through Claude Code.

## Instruction precedence

1. Explicit user instruction in the current task.
2. `docs/DECISIONS.md` and accepted ADRs in `docs/adr/`.
3. `docs/PRD.md` and `docs/PRODUCT.md`.
4. `docs/ARCHITECTURE.md` and `docs/STACK.md`.
5. `docs/ENGINEERING_CONVENTIONS.md`, `docs/DESIGN_SYSTEM.md`, `docs/TESTING.md`.
6. Task-specific notes and existing implementation.
7. Agent assumptions.

If two authoritative documents conflict, stop and report the conflict. Do not silently choose.

## Non-negotiable product constraints

- Core functionality must not require a user account, server, internet connection, or paid service.
- Never upload photos or metadata automatically.
- No future-dated photo assignment or import.
- Preserve source originals. Derived assets must be separate files.
- A photo hidden from a video remains visible in the calendar and collection.
- Video exclusion settings are scoped to the relevant video project/type; do not globally hide a photo.
- Imported photos may be assigned to today or a past date only.
- Preserve capture timestamp separately from assigned collection date.
- Support multiple photos per collection-day; order deterministically by capture time, then stable ID.
- Upcoming dates are read-only and must never accept a photo.
- A replacement is an explicit destructive action with confirmation and a recoverable/atomic file operation where feasible.
- One reminder per collection per day at the configured local time.
- No paid SDK or subscription may become a required feature.
- No fake AI: if selection is heuristic, call it smart/automatic selection, not generative AI.

## Working method

1. Inspect the repository and current task before editing.
2. Identify the smallest vertical slice that satisfies the task.
3. State assumptions and files to change in the task summary.
4. Check current package documentation and compatibility before adding/upgrading dependencies.
5. Implement typed domain logic before UI wiring where practical.
6. Add or update tests in the same change.
7. Run formatting, lint, typecheck, unit tests, and relevant native build checks.
8. Update docs, task status, and ADRs when decisions change.
9. Report exact commands run, results, known gaps, and manual test steps.

## Do not

- Do not invent package APIs, commands, Expo config plugins, native module support, or test results.
- Do not use VisionCamera V4 examples for V5.
- Do not add a backend, analytics, ads, auth, cloud storage, or telemetry without explicit approval.
- Do not add a library merely because it appears in a GitHub list.
- Do not store large image/video blobs in SQLite.
- Do not decode a whole collection of full-resolution images into JS memory.
- Do not perform expensive rendering on the UI thread.
- Do not add arbitrary abstractions, generic factories, speculative plugin systems, or duplicate state.
- Do not leave TODO comments as a substitute for a tracked task.
- Do not mark work complete because it compiles once on an emulator.

## Data safety

- All filesystem writes must be atomic or recoverable where the platform allows.
- Use migrations; never mutate the schema without a migration.
- Validate paths and treat database paths as app-relative identifiers, not arbitrary user-controlled paths.
- Reconcile database rows and files after interrupted writes, restores, and app upgrades.
- Test low-storage, permission-denied, app-killed, and interrupted-export scenarios.
- Never log private filenames, image metadata, or personal content in production logs.

## Completion response

For each task, report:
- Summary of behavior delivered.
- Files/modules changed.
- Tests and commands run, with pass/fail.
- Device/platform tested.
- Remaining risks or limitations.
- Documentation/task status updated.
