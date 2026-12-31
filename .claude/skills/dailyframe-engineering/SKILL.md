---
name: dailyframe-engineering
description: Implement DailyFrame features while preserving offline-first privacy, date semantics, immutable originals, and native media reliability.
---

# DailyFrame engineering skill

Before implementation, read `AGENTS.md` and the relevant docs.

## Core invariants
- No future assigned dates.
- Capture instant and assigned date are distinct.
- Originals immutable.
- Media files outside SQLite.
- Video exclusions scoped to a single project.
- No automatic network upload.
- No required paid dependency.

## Required approach
- Domain rule first, UI second.
- Use repository interfaces for persistence.
- Use adapters for native camera/media capabilities.
- Add migrations for schema changes.
- Add tests for date boundaries, failures, cancellation and recovery.
- For native features, verify the actual installed API and build matrix.
- Profile on a physical device.

## Stop conditions
Stop and request a decision if the task adds cloud services, paid SDKs, analytics, destructive source mutation, future-date support, or a new privacy-sensitive permission.
