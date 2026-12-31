# Design system

## Visual direction

DailyFrame should feel calm, personal, tactile, and editorial. Photography is the content; the interface should frame it rather than compete with it. Avoid generic dashboard styling, excessive gradients, glassmorphism, oversized marketing copy, and decorative cards around every control.

## Color tokens

Use semantic tokens, not raw colors in screens. Initial palette is a starting point and must pass contrast checks in both themes.

| Token | Light | Dark | Use |
|---|---|---|---|
| background | `#F7F5F0` | `#111315` | App canvas |
| surface | `#FFFFFF` | `#1B1F22` | Main surfaces |
| surfaceMuted | `#EEEAE2` | `#252A2E` | Secondary surfaces |
| textPrimary | `#202321` | `#F3F1EC` | Main text |
| textSecondary | `#666D68` | `#AEB5B0` | Supporting text |
| accent | `#557C69` | `#8DB59D` | Primary actions/progress |
| accentContrast | `#FFFFFF` | `#102016` | Text on accent |
| border | `#DEDCD5` | `#343A3E` | Dividers/borders |
| danger | `#B64D48` | `#F08A83` | Destructive/error |
| warning | `#946A2E` | `#E4B96F` | Warning |
| overlay | `#10151299` | `#000000AA` | Scrims |

Do not use color alone to communicate state. Validate text and control contrast to WCAG AA where applicable.

## Spacing tokens

Base unit: 4 dp.

| Token | Value |
|---|---:|
| `space.0` | 0 |
| `space.1` | 4 |
| `space.2` | 8 |
| `space.3` | 12 |
| `space.4` | 16 |
| `space.5` | 20 |
| `space.6` | 24 |
| `space.8` | 32 |
| `space.10` | 40 |
| `space.12` | 48 |
| `space.16` | 64 |

Use 16–20 dp screen gutters on phones. Avoid arbitrary one-off values unless a media crop or platform-native control requires them.

## Typography

Use platform system fonts initially for small binary size and native rendering. A bundled font requires license review and a measurable design benefit.

| Style | Size / line height | Weight |
|---|---|---|
| Display | 32 / 38 | 600 |
| Heading 1 | 26 / 32 | 600 |
| Heading 2 | 22 / 28 | 600 |
| Heading 3 | 18 / 24 | 600 |
| Body | 16 / 24 | 400 |
| Body small | 14 / 20 | 400 |
| Caption | 12 / 16 | 500 |
| Button | 15 / 20 | 600 |

Allow system text scaling. Do not shrink text to force a layout.

## Shape and elevation

- Card radius: 16 dp.
- Small control radius: 10–12 dp.
- Pill radius only for chips/segmented controls.
- Use subtle elevation sparingly; prefer tonal surface separation.
- Touch targets: aim for at least 44–48 dp.
- Do not wrap every element in a card.

## Motion

- Short feedback: 120–180 ms.
- Standard transitions: 180–260 ms.
- Use spring motion only where it communicates physical movement.
- Respect reduced-motion settings.
- No animation may delay capture, save, export, or destructive confirmation.

## Photography surfaces

- Preserve image aspect ratio unless the user explicitly chooses a crop.
- Use stable placeholders while thumbnails load.
- Avoid stretching.
- Use low-resolution thumbnails in grids and decode full-resolution assets only in detail/edit flows.
- Calendar thumbnails should not obscure date labels or accessibility information.

## Screen states

Every screen with asynchronous data must define loading, empty, error, permission-denied, and populated states. Disabled actions need a clear reason when the reason is not obvious.
