# ADR 0006: No paid AR SDK in the baseline

- Status: Accepted
- Date: 2026-12-30

## Context
The app must not require paid services or a subscription. Commercial AR SDKs can have usage, production, or asset licensing fees.

## Decision
Do not use DeepAR, Banuba, or any paid AR SDK as a required dependency. Prototype face landmarks with a permissively licensed, on-device option and simple GPU effects. Review model and asset licenses separately.

## Consequences
Advanced Snapchat-style lenses require native engineering and may ship later than core capture. Normal camera use must never depend on face tracking.
