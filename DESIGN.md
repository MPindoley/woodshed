---
name: Woodshed
description: A personal guitar teacher drawn as engraving ink on paper, where the only hue is an interval.
colors:
  paper: '#fbfbf9'
  paper-panel: '#ffffff'
  paper-sunk: '#f0f0ec'
  paper-line: '#d4d4cf'
  paper-rule: '#8d8d88'
  ink: '#141414'
  ink-muted: '#5c5c59'
  band: '#141414'
  band-ink: '#ffffff'
  band-muted: '#a9a9a5'
  band-line: '#45453f'
  hatch: '#8b8b86'
  board-engraved: '#cdcac3'
  plate: '#0f0f0e'
  plate-panel: '#1a1a18'
  plate-sunk: '#161614'
  plate-line: '#2f2f2c'
  plate-rule: '#6b6b66'
  plate-ink: '#f4f4f1'
  plate-muted: '#a3a39e'
  plate-band: '#1e1e1c'
  plate-band-line: '#4a4a45'
  plate-hatch: '#7c7c77'
  plate-board-engraved: '#3a3935'
  int-root: '#c93a33'
  int-third: '#c98200'
  int-fifth: '#2f6fc4'
  int-seventh: '#7d4fc6'
  int-ninth: '#128377'
  int-eleventh: '#378434'
  int-thirteenth: '#c14885'
  plate-int-root: '#e5534b'
  plate-int-third: '#f2a93b'
  plate-int-fifth: '#4c8fe6'
  plate-int-seventh: '#a374e8'
  plate-int-ninth: '#2fb5a5'
  plate-int-eleventh: '#5fbf5a'
  plate-int-thirteenth: '#ec6fae'
  rosewood: '#3d2619'
  maple: '#d8b47e'
typography:
  readout-hero:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '7.5rem'
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: '-0.02em'
    fontFeature: 'tnum'
  readout:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '3.5rem'
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: '-0.02em'
    fontFeature: 'tnum'
  display:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '3.25rem'
    fontWeight: 800
    lineHeight: 1
    letterSpacing: '-0.015em'
    fontFeature: 'tnum'
  headline:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 800
    lineHeight: 1.25
  title:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 800
    lineHeight: 1.55
  body:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: 'tnum'
  label:
    fontFamily: 'Woodshed Accidentals, Atkinson Hyperlegible Next, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 600
    lineHeight: 1.43
rounded:
  hairline: '1px'
  sm: '2px'
  xl: '3px'
  2xl: '4px'
  full: '9999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '20px'
  2xl: '24px'
  3xl: '32px'
components:
  button-primary:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.paper}'
    rounded: '{rounded.sm}'
    padding: '6px 16px'
    height: '44px'
  button-primary-lg:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.paper}'
    rounded: '{rounded.sm}'
    padding: '6px 20px'
    height: '56px'
  button-secondary:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '6px 16px'
    height: '44px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    padding: '6px 16px'
  icon-button:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    size: '44px'
  chip-idle:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '4px 10px'
    height: '44px'
  chip-selected:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '4px 10px'
    height: '44px'
  chip-done:
    backgroundColor: 'transparent'
    textColor: '{colors.ink-muted}'
    rounded: '{rounded.sm}'
    padding: '4px 10px'
    height: '44px'
  segmented-option:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '0 14px'
    height: '44px'
  input:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '0 12px'
    height: '44px'
  input-lg:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.headline}'
    rounded: '{rounded.sm}'
    padding: '0 12px'
    height: '56px'
  cover-band:
    backgroundColor: '{colors.band}'
    textColor: '{colors.band-ink}'
    padding: '0 16px'
    height: '56px'
  sheet:
    backgroundColor: '{colors.paper-panel}'
    textColor: '{colors.ink}'
    width: '28rem'
  tab-bar-item:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink-muted}'
    typography: '{typography.label}'
    height: '60px'
  rehearsal-mark:
    textColor: '{colors.ink}'
    size: '24px'
  keycap:
    textColor: '{colors.ink}'
    rounded: '{rounded.sm}'
    padding: '0 6px'
    height: '28px'
---

# Design System: Woodshed

## Overview

**Creative North Star: "The Engraved Method Book"**

Woodshed looks like a page from an engraved method book: black ink on near-white paper by day ("Paper"), white
engraving on a black plate at night ("Plate"). A theme setting picks System, Paper or Plate. The interface is ink and
nothing else: one ink, two greys, hairline rules and sharp 2 px corners. Hue appears in exactly one place: an
interval color, on the neck and in the small markers that stand for a degree. Because the chrome never uses color,
color always means "this is the 3rd" (or the 5th, or the root), and nothing else.

The book's own devices carry the state that a dashboard would carry with accent colors. Heavy ink (a thicker box, a
filled mark) says where you are. Fine 45° hatching says what is done. Boxed rehearsal letters (A, B, C…) give a
sequence its order. A daily session is drawn as one engraved staff: a measure per block, each as wide as its minutes,
hatched as it is finished, with a playhead in the current measure and a final double barline. A solid black cover
band across the top holds the page name, the mic and the neck settings, like the title strip of a printed part.

The density is for arm's length. The player is on a phone stand with both hands on a guitar, driving the app with a
two-button pedal, so the drill's prompt is the largest type on the page, buttons are 44 to 56 px tall and name their
pedal with a keycap, and settings fold away below the task.

**Key Characteristics:**

- Ink only: black, two greys, hairline rules; the only hue on screen is an interval color.
- One face (Atkinson Hyperlegible Next) at many sizes and weights, tabular figures everywhere.
- Sharp corners (2 px); circles only where a shape means something (markers, the unsure glyph).
- Heavy ink = here, hatching = done, boxed letters = sequence.
- Flat paper; the only shadow belongs to sheets that float over the page.
- Phone first: sticky cover band, bottom tab bar, the neck pinned just above it.

## Colors

An achromatic ink-and-paper system with eight reserved interval hues that never leave their job.

### Primary

- **Engraving Ink** (`ink`): text, the filled primary button, selected boxes, current marks, rules over sections,
  focus outlines, the meter needle. On the Plate it inverts to **Plate White** (`plate-ink`). The CSS keeps an
  `accent` token, but it is the same ink; there is no brand accent.

### Neutral

- **Paper** (`paper`) / **Plate** (`plate`): the page ground. Also the knock-out halo around every fret marker and the
  fill of ring (altered) markers, so they read on any board.
- **Panel White** (`paper-panel`) / **Plate Panel** (`plate-panel`): sheets and popovers only.
- **Sunk Paper** (`paper-sunk`) / **Plate Sunk** (`plate-sunk`): a recessed well (tracks, empty bars).
- **Hairline Grey** (`paper-line`) / (`plate-line`): 1 px dividers, done chips, the tab row's base line.
- **Rule Grey** (`paper-rule`) / (`plate-rule`): idle chip, option and tile boxes (3:1 against the page, so a
  control's edge reads), input frames, scrollbars, the meter's zone edges, done steps.
- **Quiet Ink** (`ink-muted`) / (`plate-muted`): labels, detail text, the inactive tab, done chips.
- **Hatch Grey** (`hatch`) / (`plate-hatch`): the 1 px diagonal hatch lines (every 5 px at −45°).
- **Cover Band** (`band`, `band-ink`, `band-muted`, `band-line`): the black strip across the top. Inside it focus and
  the filled-mark letter invert to the band's own ground. On the Plate the band lifts to `plate-band` so it still
  reads as a strip.
- **Engraved Board** (`board-engraved`) / (`plate-board-engraved`): the default neck, a flat grey plate with ink fret
  lines and inlays. **Rosewood** and **Maple** are optional real-wood boards, the same in both themes.

### Interval colors (reserved)

Root (`int-root`, red, square), 3rd (`int-third`, amber, circle), 5th (`int-fifth`, blue, circle), 7th
(`int-seventh`, purple, circle), 9th (`int-ninth`, teal, diamond), 11th (`int-eleventh`, green, diamond), 13th
(`int-thirteenth`, pink, diamond), altered b5 #5 b9 #9 (ink outline, ring). The Plate uses the brighter `plate-int-*`
set. The family is picked by the spelled degree number (b3 is a 3rd, b13 is a 13th); only b5, #5, b9 and #9 are
altered. Label ink inside a filled marker is white on Paper, except amber, which takes dark ink; on the Plate every
filled marker takes dark ink. The source of truth is `src/ui/interval-colors.ts` with the tokens in `src/index.css`.

### Named Rules

**The One Meaning Rule.** Hue means an interval, and nothing else. No accent color, no colored buttons, no red error,
no green success. Errors are ink text with a leading cross; a pass is ink with a check.

**The Never Alone Rule.** An interval color always travels with its marker shape and its label (degree, interval or
note). A degree in text gets its small shaped marker beside it, never a colored word.

**The Ink-Weight Function Rule.** Chord function on progression timelines (tonic, subdominant, dominant) is shown by
the T/S/D letter and the weight of the rule above the bar (`fn-*` tokens are ink and greys), never by hue, and never on
fretboard markers.

## Typography

**Display Font:** Atkinson Hyperlegible Next (self-hosted variable, weights 200–800, with system-ui fallback)
**Body Font:** the same face
**Accidentals:** a 3 KB Noto Music subset ("Woodshed Accidentals", U+266D–266F) supplies ♭ ♮ ♯ ahead of Atkinson in
the stack.

**Character:** one legible grotesque doing every job by size and weight, like a method book set in a single family.
Figures are tabular throughout (`font-variant-numeric: tabular-nums` on the body), so timers, bpm and degrees never
jitter.

### Hierarchy

- **Hero readout** (800, 7.5rem, 6rem on a phone, line-height 0.85): one per screen at most; the session's countdown
  to the next block.
- **Readout** (800, 3.5rem, 0.85, −0.02em): timers, bpm, cents, times; a small regular unit follows at 1rem, 70%
  strength. A medium readout is 2.25rem.
- **Display** (800, 3.25rem, 1, −0.015em): the drill prompt (the note to find, the triad, the scale name), the largest
  type on any page that is not a readout. On a phone the scale name steps down to 3rem.
- **Headline** (800, 1.5rem): the session block title in the band; the large text field for a typed chart.
- **Title** (800, 1.125rem): section titles (Panel, Sheet header, Disclosure label); the phone band's page name.
- **Body** (400, 1rem): instructions and details; muted text for the quiet half of a line. Verdict at `lg` is 1.25rem.
- **Label** (600, 0.875rem, Quiet Ink): field labels and group names in the rail. Sentence case, no tracking, no
  capitals.

Weights carry state: 800 (extrabold) for headings, the selected option and the current tab; 700 for button text; 600
for idle options and labels; 400 for reading text.

### Named Rules

**The Real Accidentals Rule.** Display text runs through `music()` so b and # become ♭ and ♯; the engine and typed
input stay ASCII. Nashville numbers on screen go through `NumberLabel`: qualities are raised (5⁷) and the minor sign is
a raised minus (6⁻).

**The One Face Rule.** Never add a second family or a system display face; hierarchy comes from size and weight.

## Layout

- **Breakpoints.** "Phone" is under 48rem wide _or_ at most 31.25rem tall (short landscape). `md` (48rem) and up is
  the laptop/iPad layout.
- **Phone portrait.** The page scrolls as a whole. A sticky cover band (56 px: page name, Mic with a live five-bar
  level, Neck settings). The neck sits sticky just above a fixed bottom tab bar (60 px plus the safe area): Today,
  Solo, Harmony, Ear, More; More opens the Pages sheet with every page. Page padding 16 px, sections 20 px apart.
- **Short landscape (≤ 500 px tall).** No tab bar; a Menu icon button joins the band and opens the Pages sheet. The neck
  scrolls with the page instead of sticking, so it never covers the task.
- **Laptop and iPad (`md`+).** The band across the top (wordmark "Woodshed" at 1.25rem extrabold), a 14rem page rail
  on the left grouped Practice / Fretboard / Tools, the task first and its settings below it (max width 64rem, padding
  24 px by 32 px, sections 24 px apart), the fretboard full width along the bottom over a hairline.
- **The session screen.** While a Today session runs it owns the screen: no rail, no tab bar, no page menu. The band
  grows to hold the staff, the block title and the block timer as a readout; the drill fills the middle; a pedal bar is
  pinned at the bottom with what comes next and the two pedal buttons (← secondary on the left, → primary on the
  right, 56 px tall).
- **Rhythm.** Spacing steps of 4 px: 8 and 12 px inside controls and rows, 16 px between controls, 20–24 px between
  sections. Control rows wrap on wide screens; on a phone, option rows stay one line and scroll sideways.
- **Targets.** 44 px minimum for every button and select on touch screens. Keyboard focus scrolls clear of the sticky
  band and the neck.
- **Neck.** High E on top, like tab; left-handed mode mirrors it. On a phone it is a sideways strip at about 1:1
  (markers about 26 px) that scrolls itself to the notes in play.

**The Task First Rule.** The drill, prompt or readout leads every page; settings fold below it in a Disclosure, one tap
away. Neck settings live in their own sheet, and the board shows only a caption.

## Elevation & Depth

The page is flat paper. Depth comes from ink: rules, hairlines and the black band. The one shadow belongs to surfaces
that float over the page (sheets, popovers, dialogs).

### Shadow Vocabulary

- **Sheet** (`box-shadow: 0 16px 40px -12px rgb(20 20 20 / 0.32), 0 2px 6px rgb(20 20 20 / 0.12)`; on the Plate
  `0 16px 40px -12px rgb(0 0 0 / 0.7), 0 2px 6px rgb(0 0 0 / 0.5)`): the Mic, Neck and Pages sheets. On a phone the
  sheet adds a 50% black backdrop.

**The Flat Paper Rule.** Nothing on the page casts a shadow. Panels are separated by a rule, not lifted onto a card.

## Shapes

Sharp, engraved corners: every radius token is 2 px (1 px for the smallest; 3 and 4 px exist but are rare). Circles
appear only where the circle is the meaning: circle markers for 3rds, 5ths and 7ths, the ring for altered notes, and
the round "?" of an unsure verdict.

Lines do the structural work:

- **Hairline** (1 px Hairline Grey): dividers, done boxes, the tab row's base line. Idle controls take the 1 px Rule
  Grey box.
- **Section rule** (1 px ink): above a Panel and the phone tab bar.
- **Heavy ink box** (2 px for selected, 2.5 px for current): where you are and what you chose.
- **Underline** (3 px ink): the current tab, the active phone tab (a bar across its top).
- **Hatching** (1 px lines every 5 px at −45°): finished measures, finished steps, the in-tune or on-time zone on a
  meter.
- **Rehearsal mark**: a bold letter in a thin square box, 24 px (18 px on the staff). Filled with ink when current.

## Components

Build every page from `src/ui` and the tokens in `src/index.css`; never inline a copy of a component's look.

### Buttons

- **Shape:** 2 px corners, 1.5 px ink border, 700 text; heights 36 / 44 / 56 px (sm / md / lg, lg is 800).
- **Primary:** filled ink with paper text; the one main action on a screen, the → action when there is one. Hover
  lightens to 85% ink.
- **Secondary:** ink outline, transparent; hover adds a 7% ink wash.
- **Ghost:** text only, underlined on hover.
- **Keycap:** a drill's → and ← buttons carry a `Kbd` cap (a 28 px box with a 2.5 px bottom edge) naming the pedal, on
  touch screens too. Other keys' caps hide on touch screens. A primary with a keycap has no play icon.
- **Actions:** on a phone a drill's buttons sit in two columns like the pedal: ← on the left, → on the right.
- **IconButton:** a square 44 px with a 25% current-color border that goes full on hover or when its sheet is open;
  always labelled.
- **Disabled:** 40% opacity, no pointer.

### Chips and choices

- **Chip** (a chord in a progression, a card, a tile; 44 px min, may stack a number over a name): idle is a 1 px rule
  grey box with 600 text; **current** is a 2.5 px ink box (where you are); **selected** is a 2 px ink box with 800 text (the
  chosen value); **done** is a hairline box, muted text and a small check in the corner.
- **Segmented, boxes:** a row of 44 px options; the pressed one is the 2 px ink box with 800 text. Only the primary
  button is ever filled.
- **Segmented, tabs:** the page-level mode switch: an underlined row over a hairline, the current tab in 800 ink with a
  3 px underline, others muted. The mode lives in the URL (`?tab=`) and the chosen tab scrolls into view on a phone.
- **DegreeChip:** a degree set as text: its small shaped marker, the degree in 800, the note muted.

### Inputs / Fields

- **Style:** 44 px tall, 1 px Rule Grey frame, page-colored fill, 2 px corners; the label above in Label type. Select
  draws its own chevron. A large text field (56 px, 1.5rem bold) is for a field that is the task itself, such as the
  Harmony chart.
- **Toggle:** a native checkbox in ink (`accent-color`), with its label, 44 px row.
- **Focus:** a 2 px ink outline offset 2 px everywhere; inside the band it is band ink.
- **Error:** ink text with a leading ✗ cross icon in the help line's place, so the layout doesn't jump.

### Containers

- **Panel:** a titled section set off by a 1 px ink rule above it, title in 800 at 1.125rem. No box, no fill.
- **Disclosure:** settings folded below the task: a hairline, a chevron that turns, the label in 800 and the current
  values muted.
- **Sheet:** a modal dialog; a bottom sheet with an ink top edge on a phone (up to 85% of the height), a 28rem popover
  under the band on wider screens; Panel White, the sheet shadow, a header with a close icon button. Esc, the close
  button and a tap outside close it, and focus returns where it was.
- **MicOff:** a strip between hairlines saying what the mic would add, with a small "Turn the mic on" button.

### Navigation

- **Cover band:** black, 56 px, sticky on a phone. Mic shows a live five-bar level and "Mic" or "Mic off".
- **Rail (md+):** grouped page links, 44 px rows; the current page is a 2 px ink box in 800, others 600 with a 7% wash
  on hover.
- **Phone tab bar:** five equal tabs over a 1 px ink rule; the active one in 800 ink with a 3 px bar across its top,
  others muted 600. Text labels only.

### Feedback

- **Verdict:** a glyph (check for pass, a circled ? for unsure, a cross for miss, none for info), a bold title and a
  muted detail. The mic can pass or be unsure; only the player marks a miss. Announced politely.
- **Readout:** a big tabular number with a small unit (see Typography).
- **Meter:** a centre-zero scale for cents or ms: labelled ticks, a hatched target zone, a 3 px ink needle, and the
  signed value plus a word (flat / in tune / sharp, early / on time / late), so it never relies on color.

### Engraving (signature)

- **Staff:** the session as one staff system: five-line measures, one per block, widths in proportion to minutes;
  rehearsal marks above (filled when current, faded when done); done measures hatched; the current one hatched up to a
  2 px playhead; a final barline. Draws in current color, so it works in the band and on paper.
- **Stepper:** the steps of one exercise (Name → Sing → Play): numbered 24 px boxes joined by short hairlines; done
  steps hatched with a check, the current one filled ink with its name in 800.
- **Mark:** the rehearsal letter on its own, for block lists and plans.

### Fret markers (signature)

Interval color in its interval shape (root square with 2 px corners, circles, diamonds, altered ring 3 px), each on a
5 px page-colored halo that knocks the board out beneath it. Labels at 800, 17 px (13 px for three characters), in the
marker's label ink. A ghost (faded context or the ghosted hint level) is a 28% tint with a dashed outline, its label in
ink. Hint fade has four levels: full labels, dots, ghosted dots, hidden.

### States at a glance

| State             | How it is drawn                                                                    |
| ----------------- | ---------------------------------------------------------------------------------- |
| Current (here)    | Heavy ink: 2.5 px box, filled rehearsal mark or step, 3 px underline, the playhead |
| Selected (chosen) | 2 px ink box and 800 text; never a fill                                            |
| Done              | Hatching, a check, muted text                                                      |
| Hidden answer     | Board caption "Answer hidden"; markers absent until revealed                       |
| Revealed          | Markers on the neck, drawn in with a short line draw where a path is shown         |
| Graded            | A Verdict line (pass, unsure, miss); never color                                   |
| Live note         | A marker pulse (scale 0.7 → 1.6, fading, 450 ms)                                   |

### Motion

Motion only where it explains something, and none with reduced motion: a heard note pulses (450 ms ease-out), a path
draws its line (500 ms), a sheet rises 12 px and fades in (220 ms, `cubic-bezier(0.16, 1, 0.3, 1)`), the meter needle
slides (150 ms), the Disclosure chevron turns (150 ms). Color changes on hover take 150 ms. Under reduced motion the
animations are off and sideways scrolling jumps instead of gliding.

### Voice in UI copy

Plain, short, encouraging, sentence case. Name the action ("Show answer", "Got it", "Turn the mic on"). Report what
happened ("Heard it", "Right note, 12¢ sharp", "Heard E, expected F", "Not sure, try again"; "5 of the last 7 days").
No streaks, no "missed" days, no guilt, no exclamation marks, no confetti.

## Do's and Don'ts

### Do:

- **Do** keep the chrome to ink, two greys and hairlines; the only hue is an interval color from the tokens.
- **Do** pair every interval color with its marker shape and a label.
- **Do** mark where you are with heavy ink, what is done with hatching, and sequence with boxed rehearsal letters.
- **Do** keep one primary (filled) button per screen, the → action when there is one, with its keycap.
- **Do** show selected choices as a 2 px ink box with 800 text.
- **Do** use 2 px corners and 44 px minimum targets on touch.
- **Do** set the drill prompt at display size, the largest thing on the page, with real accidentals via `music()`.
- **Do** put settings below the task (Disclosure) or in the Neck sheet.
- **Do** use the app's own SVG icon set (24 px grid, outline strokes in current color).

### Don't:

- **Don't** use hue for buttons, links, focus, errors, success or chord function.
- **Don't** fill a selected option or a current tab with ink; filled is only the primary button, the current mark and
  the current step.
- **Don't** put cards with shadows on the page; only sheets cast a shadow.
- **Don't** round corners beyond 2 px, or use circles where the circle means nothing.
- **Don't** use text glyphs as icons (▶ ★ ✓) or emoji; draw them from `src/ui/icons.tsx`.
- **Don't** add small uppercase labels or eyebrow lines above headings; labels are sentence case at 0.875rem.
- **Don't** add a second typeface or letter-spaced capitals.
- **Don't** show streaks, broken chains, red "missed" states or celebration effects.
