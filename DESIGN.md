# Design brief

The look of the attendance app. It takes **Nítido**, the style of the restaurant system, so both feel like one family. Only the light theme exists.

## Personality

**Plain/Neutral:** precise business software. The app is mostly tables, dates and hours that HR reads for a long time, so it is quiet, structured and easy to scan. Colour is kept for what needs attention.

| Ingredient | Choice |
|---|---|
| Typeface | Inter, one family |
| Colour | White and cool greys, with deep teal `#0d6e66` as the main colour. The menu is dark slate. Only it and a notice are dark |
| Shadows | Almost none: a very light one on cards and tables, a medium one on the card before the menu, and a large one only on what opens above the page |
| Radius | 4 / 8 / 12 |
| Icons | Lucide |
| Images | None |
| Glass | Only dialogs |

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
type-scale: 12 14 16 18 20 24 28 32
spacing-scale: 2 4 8 12 16 24 32 40 48
palette: primary #0d6e66, grey #556371, ink #16202a, bg #f3f5f7, surface #ffffff, danger #c4302b, warning #c27a00, success #1f9d57, accent #dcefec, menu #1f2a35, menu-mark #5cc4b8, table-head #e8ecf0
radius: 4 8 12 999
shadows: sm 0 1px 2px rgba(16,32,42,.05); md 0 4px 12px rgba(16,32,42,.07); lg 0 16px 40px rgba(16,32,42,.18)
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

- Text has a contrast of at least 4.5:1, and shapes 3:1. `src/theme.test.ts` checks it, also for text on glass.
- The edge of a field and of an outlined button is `--input`. `--border` is for lines around cards and for a button that is off.
- The usual case stays quiet: *Aprobado* is grey, and only *Pendiente* is amber. `--accent`, the soft teal, is only for a punch that has just arrived and for the role that is chosen.
- Focus is a solid 3px `--ring`. Inside the menu it is `--menu-mark`, because the ring can't be seen on a dark surface.
- The title of a page, the count of the day and the recovery code are 32px. Nothing else is that big.
- A link to another screen is `--primary`, in 600 and underlined. What does something is a button.
- Body text is 16px. 14px is only for secondary data, such as a version, and for the error below a field, so that it also fits below a narrow one.
- Weights: 400 for text, 600 for labels, 700 for headings. Never below 400.
- Distances: 24 inside a card, 32 around a page and between its groups. In a form, 16 between fields, 8 from a label to its field, and 4 from a field to its error, so that it is clear whose it is.
- A form has one column. In a wide one, two short fields that belong together go side by side, such as a password and its repetition.
- A choice that needs explaining, such as a role, is made with radio buttons, each with its line. None is chosen beforehand.

## Layout

A header with the name and the state of the server, a menu at the left, and the page. The menu is 240px wide. In a window under 900px only its icons stay, in 72px.

At the right of the header, the name and the role of who is logged in open a menu. A long name is cut before anything else is.

**Before the menu** there is one white card in the middle, under the header: the setup, the login, the passwords and the recovery code. It is 440px wide, or 600 with pairs of fields or a lot to read. Its main button takes the whole width. In the narrow one there are 24px below the title and above that button. The wide one keeps 16, so that the setup fits with all its errors in the window as it opens, of 1100 × 720.

A dialog is 512px wide, or 640 with many fields. One that doesn't fit in the window scrolls inside.

A **notice**, at the bottom right, says that something worked when the place where it was asked for has closed. If that place is still open, a state next to the button says it.

## Motion

Short, and only to show a change. It is all in `src/motion.css`.

| What | How |
|---|---|
| Hover | 200 ms |
| Dialog | Opens in 320 ms and closes in 200 ms |
| Menu of the user | Opens in 160 ms |
| Notice | Appears in 250 ms and stays 3.5 seconds |
| Mark of the menu | Slides to the open section in 350 ms |
| Section, and the card before the menu | Appears in 250 ms |
| List, when it first appears | Its rows rise in 300 ms, 40 ms apart, and all from the ninth on at once |
| New punch | Only its row moves, in 500 ms. The tag *Nueva* stays 4 seconds |

- With reduced motion on, nothing moves.
- **A dialog is glass, and the page behind it is blurred itself.** A blur of the glass alone isn't drawn without graphics acceleration, and then the dialog can't be read. With reduced transparency it is solid.
- **In a window under 1200px the glass is thicker**, `--glass-over-menu`, because there a dialog can be over the dark menu and its text couldn't be read.
