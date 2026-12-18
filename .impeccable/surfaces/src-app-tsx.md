---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css","src/ui","src/modules","src/fretboard"]
---

# Surface: the Woodshed app (every route)

Mode: Operate. A practice tool used at arm's length on a phone stand, guitar in hand, often at night, driven by a
2-button pedal. Success is the player finishing the routine without touching the screen.

- Audience and job: Matt, one returning player; run the daily routine and the drills, read the neck, act on the pedal.
- Constraints: interval colors and marker shapes are binding; never color alone; 44 px targets; keyboard and pedal
  everywhere; reduced motion; offline (fonts self-hosted).
- Chosen 2026-12-17 from three sketches (Engraved, Pedalboard, Material 3).
- Unresolved: none for the look; teaching questions for Phase 6.6 live in the plan.

## Direction contract

THESIS: Color means one thing. The UI is engraving ink on paper (or on a plate at night); the only hues on screen
are interval colors on the neck. It refuses the category default of a dark dashboard with an accent color and
rounded cards.

OWN-WORLD: paper #fbfbf9 and ink #141414 (dark plate #0f0f0e and #f4f4f1), two greys, 1 px hairline rules, 2 px
corners, black-filled primary, outlined secondary, a solid black cover band holding the page or session header,
boxed rehearsal letters, fine diagonal hatching for what is done, keycap glyphs for keys. Atkinson Hyperlegible
Next, tabular figures throughout.

STORY: Matt glances and knows where he is in the session, what to play, what the mic heard, and what each foot does.

FIRST VIEWPORT: (session) the cover band with the staff system and the block timer at 56 px; the drill's prompt as
the largest type on the page; the neck strip full width; the pedal bar pinned at the bottom, → as the black button.
(Pages) the cover band with the page title and the mic, the task first, settings folded below.

FORM: Direction A "Engraved" (the method book and engraved notation), position 5 of 7 on the ordered list, the
assigned roll. seed:4a6b1932b002decd

SIGNATURE: the session as one engraved staff system: one measure per block, its width its minutes, rehearsal marks
A–I, hatched when done, a playhead in the current measure, a final barline.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
