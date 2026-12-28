# Design brief

The look of the attendance app. It takes **Nítido**, the style of the restaurant system, so both feel like one family. Only the light theme exists.

## Personality

**Plain/Neutral:** precise business software. The app is mostly tables, dates and hours that HR reads for a long time, so it is quiet, structured and easy to scan. Colour is kept for what needs attention.

| Ingredient | Choice |
|---|---|
| Typeface | Inter, one family |
| Colour | White and cool greys, with deep teal `#0d6e66` as the main colour |
| Shadows | Almost none: a very light one on cards |
| Radius | 4 / 8 / 12 |
| Icons | Lucide |
| Images | None |

## Where it is designed

**The source of truth for the design is the project in Claude.** The style and the screens are decided there before they are coded:

- [Asistencia design system](https://claude.ai/artifact/FwRjBx7aEoiWvaTmuw2Ha4): colours, type, spacing and components.
- [Asistencia screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb): every screen in all its states.

This file is the copy of those decisions in the repository. If the two differ, the project in Claude is right and this file is corrected.

A change made there never reaches the app by itself: this file is updated first, and then `src/index.css` and the components follow it. Both links are private to their owner. A token or component marked *Proposed, not in the app yet* exists only there.

## Audience and goal

HR staff and managers at an office PC, all in Spanish (es-BO). They look for who is late, absent or has a missing punch, and they correct and export it.

```tokens
personality: plain-neutral (Nítido)
font-families: Inter, system-ui
icon-pack: lucide
type-scale: 12 14 16 18 20 24 28
spacing-scale: 2 4 8 12 16 24 32 40 48
palette: primary #0d6e66, grey #556371, ink #16202a, bg #f3f5f7, surface #ffffff, danger #c4302b, warning #c27a00, success #1f9d57
radius: 4 8 12 999
shadows: sm 0 1px 2px rgba(16,32,42,.05); md 0 4px 12px rgba(16,32,42,.07)
```

## Rules

- Every colour comes from a name in `src/index.css`. Components never write a colour of their own.
- **A state is always written, not only coloured.** The dot next to it helps to find it, but the text says it.

  | Meaning | Text | Dot |
  |---|---|---|
  | Works | `--success-text` | `--success` |
  | Waiting, or retrying by itself | `--warning-text` | `--warning` |
  | Needs someone to act | `--destructive-text` | `--destructive` |
  | Not known | `--muted-foreground` | `--input` |

- Text has a contrast of at least 4.5:1, and shapes 3:1. `src/theme.test.ts` checks it.
- Body text is 16px. 14px is only for secondary data, such as a version.
- Weights: 400 for text, 600 for labels, 700 for headings. Never below 400.
- With reduced motion on, nothing moves.
