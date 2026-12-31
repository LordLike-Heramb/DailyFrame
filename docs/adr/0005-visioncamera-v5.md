# ADR 0005: VisionCamera V5 as camera candidate

- Status: Accepted for proof of concept, not yet production approval
- Date: 2026-12-30

## Context
DailyFrame needs configurable camera capture and optional frame processing. VisionCamera V5 is actively maintained and has a substantially changed API compared with V4.

## Decision
Prototype with VisionCamera V5. Do not use V4 API examples or assume V4 plugins work with V5. Confirm exact Expo/RN/Nitro peer compatibility and physical-device behavior before production adoption.

## Consequences
Requires custom native development builds and native toolchain maintenance. Camera adapter isolates the dependency.
