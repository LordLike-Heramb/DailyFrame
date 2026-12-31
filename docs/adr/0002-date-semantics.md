# ADR 0002: Capture timestamp and assigned collection date are separate

- Status: Accepted
- Date: 2026-12-30

## Context
A photo's EXIF timestamp may be absent, incorrect, UTC-shifted, or different from the day the user wants it to appear in a collection.

## Decision
Store capture instant/offset metadata separately from a date-only assigned value interpreted in the collection timezone. Enforce no-future assignment in domain logic.

## Consequences
Sorting and calendar grouping are deterministic; imports can be corrected by the user. Timezone policy must be explicit and tested. Do not derive assigned date directly from UTC without a deliberate conversion rule.
