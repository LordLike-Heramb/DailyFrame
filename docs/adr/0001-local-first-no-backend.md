# ADR 0001: Local-first core with no backend

- Status: Accepted
- Date: 2026-12-30

## Context
The product must be free to use, private, and usable offline. Core features do not require multi-device sync or collaboration.

## Decision
Store structured metadata in local SQLite and media in app-private files. Do not introduce a backend, account, cloud media store, analytics, or automatic upload for the core product.

## Consequences
Positive: low operating cost, offline operation, simpler privacy posture, no server dependency.  
Negative: no automatic cross-device sync; backup/restore becomes a critical feature; device loss can mean data loss without user-created backup.

## Revisit when
A concrete user requirement for sync/collaboration exists and privacy, cost, encryption, conflict resolution, and consent have been designed.
