# DailyFrame

**A private, offline-first home for the photographs that make up your life.**

DailyFrame is a mobile photo-memory application built around dated collections, calendar-based browsing, ordinary albums, creative editing, and locally generated memory videos. Your photos stay on your device unless you explicitly export or share them.

> **Project status:** Product specification and implementation planning. Not production-ready.  
> **Platforms:** Android first for initial device validation; iOS is a first-class target.  
> **Initial language:** English.  
> **Backend:** None required for core functionality.

## Product principles

1. **Local by default:** no automatic photo uploads, account requirement, analytics SDK, or cloud dependency for core features.
2. **Originals are sacred:** editing, collage creation, and video generation never destructively alter source photos.
3. **Dates are explicit:** capture timestamp and the calendar day assigned to a collection are separate concepts.
4. **No future entries:** users may import photos for today or a past date, never a future date.
5. **Useful without a network:** browsing, capture, collections, reminders, editing that is supported locally, and export should work offline.
6. **Honest automation:** generated highlights must be explainable and user-adjustable; never imply an AI model ran when it did not.
7. **Small and maintainable:** avoid large bundled models, redundant native dependencies, and speculative abstractions.

## Documentation entry points

Read these in order before implementing features:

1. [`docs/PRODUCT.md`](docs/PRODUCT.md) — product definition and non-goals.
2. [`docs/PRD.md`](docs/PRD.md) — functional requirements and acceptance criteria.
3. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system boundaries, data model and flows.
4. [`docs/STACK.md`](docs/STACK.md) — approved technology choices and validation gates.
5. [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — milestones and sequencing.
6. [`docs/TASKS.md`](docs/TASKS.md) — implementation backlog.
7. [`docs/ENGINEERING_CONVENTIONS.md`](docs/ENGINEERING_CONVENTIONS.md) — coding and repository standards.
8. [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — visual system and interaction rules.
9. [`docs/TESTING.md`](docs/TESTING.md) — quality gates.
10. [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) — instructions for coding agents.

## Repository status

The starter documentation is intentionally not accompanied by fabricated app code. The first implementation milestone is a verified Expo scaffold, CI, database migrations, file-storage boundary, and a working vertical slice. Do not claim a feature is implemented until it exists and passes its acceptance tests.

## Quick start (after scaffold is created)

The exact commands and versions must be generated from the chosen Expo SDK and verified dependency matrix. Do not paste stale package versions from this document.

```bash
npm install
npx expo-doctor
npx expo start
```

For native modules, build and run a development client. Expo Go is not the target runtime for the full application.

## Technology shortlist

- Camera: [react-native-vision-camera](https://github.com/margelo/react-native-vision-camera) **V5 only**.
- Graphics and compositing: [react-native-skia](https://github.com/Shopify/react-native-skia).
- Face tracking research: [MediaPipe samples](https://github.com/google-ai-edge/mediapipe-samples); requires native integration and a platform-specific implementation plan.
- Collage prototype/reference: [react-native-images-collage](https://github.com/Qeepsake/react-native-images-collage); evaluate compatibility and maintenance before adoption.
- Native video: [Android Media3 Transformer](https://developer.android.com/media/media3/transformer) and [Apple AVFoundation](https://developer.apple.com/documentation/avfoundation).
- Video-engine candidate for a time-boxed spike: [Project Yoked Expo Media Engine](https://github.com/SirStig/projectyoked-expo-media-engine). Do not make it a production dependency until it passes the gates in `docs/DEPENDENCY_EVALUATION.md`.

## License and third-party notices

Choose a project license only after deciding ownership and contribution policy. Every third-party library, model, font, filter, sticker, and music asset needs a recorded license and attribution review. See `docs/DEPENDENCY_EVALUATION.md` and `THIRD_PARTY_NOTICES.md`.

## Contributing

All changes should be scoped to a task in `docs/TASKS.md`, include tests, update relevant docs, and pass the quality gates in `docs/TESTING.md`. Avoid broad rewrites without an approved decision record.
