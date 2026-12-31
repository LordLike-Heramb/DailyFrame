# ADR 0004: Platform renderers consume a shared timeline manifest

- Status: Accepted direction; implementation pending
- Date: 2026-12-30

## Context
Android and iOS use different native media frameworks. A third-party Expo media engine may be useful but could become unmaintained or incompatible.

## Decision
Define a versioned platform-neutral timeline manifest. Android Media3 and iOS AVFoundation adapters consume it. A third-party engine may be evaluated behind the same interface but must not own domain selection or project state.

## Consequences
Some native implementation work is required. The app can replace a renderer without rewriting photo eligibility, highlight scoring, or UI.
