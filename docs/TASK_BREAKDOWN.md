# Task breakdown rules

Every task must be small enough to review and test independently.

## Required task template

```md
### DF-XXX — Short imperative title
Status: TODO
Priority: P0 | P1 | P2
Depends on: DF-YYY
Requirements: PRD IDs
Scope:
- Included behavior
- Explicitly excluded behavior

Acceptance criteria:
- [ ] Observable outcome 1
- [ ] Observable outcome 2

Failure cases:
- Permission denied
- Insufficient storage
- Process killed/interrupted
- Invalid or missing media
- Offline state

Tests:
- Unit:
- Integration:
- E2E:
- Physical device:

Files/modules expected:
Risks:
```

## Slicing guidance

- Prefer one end-to-end behavior over broad infrastructure with no user-visible result.
- Separate schema migration from feature UI, but include a migration test.
- Native feature work starts with a small proof of concept.
- Do not combine Expo SDK upgrades with major camera/video changes.
- Every task must state what it does not change.
- Avoid tasks titled "implement complete app", "make UI beautiful", or "add AI".
