# Claude Code project instructions

Follow `AGENTS.md` as the canonical agent policy. This file adds workflow guidance for Claude Code.

## Before using tools

- Inspect `git status`, repository structure, package manager, Expo SDK, React Native version, and native project state.
- Read the relevant docs and task. Do not assume the scaffold or dependency versions.
- For library APIs, prefer the installed package's types and official documentation. For VisionCamera, use V5 documentation and V5 API patterns only.

## Plan-first rule

For work touching native modules, media files, database schema, photo dates, permissions, export, or video rendering:
1. Produce a concise implementation plan.
2. List affected boundaries and failure cases.
3. Identify tests and real-device checks.
4. Wait for approval if the task changes a locked product rule, adds a paid/cloud dependency, or changes data semantics.

For small UI-only tasks, proceed without unnecessary ceremony.

## Code quality

- Keep changes narrow.
- Prefer named domain functions over dense inline logic.
- Keep UI components presentational; place rules in domain/use-case modules.
- Do not introduce a new dependency if platform APIs or existing approved libraries suffice.
- Do not change unrelated formatting or files.
- Never suppress TypeScript errors with `any`, `@ts-ignore`, or broad eslint disables to get a green build. Explain and narrowly justify unavoidable interop exceptions.

## Media-specific safeguards

- Treat original assets as immutable.
- Use thumbnail/proxy assets for lists and previews.
- Stream or process media in bounded batches.
- Ensure cancellation and cleanup for background work.
- Record export progress and recoverable failure state.
- Do not promise background exports will continue indefinitely; platform background execution is constrained.

## Final response

Use the completion format defined in `AGENTS.md`. Be factual; do not claim tests or device checks that were not run.
