# ADR 0003: Original media is immutable

- Status: Accepted
- Date: 2026-12-30

## Decision
Never overwrite source photo bytes during editing, collage, or video creation. Store edits as project state and/or separate derived assets with provenance. A user-requested replacement of a collection entry is a distinct, confirmed operation that updates the entry's source reference safely.

## Consequences
Requires additional storage for derived assets. Enables undo/re-edit/re-export and protects memories from accidental destructive operations.
