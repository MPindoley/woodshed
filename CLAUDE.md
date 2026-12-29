# Woodshed: notes for Claude Code

Personal guitar and music theory app for one player, Matt. SPEC.md is the build spec. This file holds the
conventions and every decision made since, so they carry across sessions. Update it whenever a decision is made.

## Workflow

- Build one phase at a time (SPEC "Build phases"). End every phase with: all checks green, push, draft PR,
  a 5-minute guitar-in-hand checklist for Matt, then **stop and wait for his feedback**.
- Resuming: fix what felt off first, record decisions here, then plan the next phase.
- Theory code is test-first. Small commits per feature. `npm run check` passes at every commit.
- Ask before adding a heavy dependency (audio libs, sample sets, notation renderers, storage).
- Ask Matt when a teaching choice is unclear instead of guessing.

## Commands

```bash
npm run dev     # local dev server
npm test        # vitest run
npm run lint    # eslint
npm run check   # prettier --check, eslint, tsc -b, vitest run
npm run build   # production build (Vercel runs this)
```

## Stack and layout

React + TypeScript (strict) + Vite + Tailwind v4 + Vitest + Zustand + React Router; Phase 2 adds Dexie, `pitchy` and
`fft.js`. No Tone.js: our own lookahead clock schedules every sound, backing tracks included. Deploy: Vercel previews
from GitHub pushes.

```text
src/theory/    pure TS, no React/DOM imports; every file has a colocated *.test.ts
src/ui/        design tokens, interval colors, shared components
src/audio/     Web Audio out (pluck, drone, clock, metronome, band, backing styles) and in (AudioWorklet analyser, dsp/)
src/fretboard/ SVG Fretboard component and neck geometry
src/modules/   one folder per module: today, studio, chord-lab, triads, scales, harmony, solo, ear, tuner, rhythm, notes,
               songs, ideas, transcribe, vocab, technique, course, review, capstone, journal, progress
src/data/      Dexie schema and repositories (attempts, sessions)
src/practice/  pure TS: the daily routine and the consistency calendar (tested like theory/)
```

- `tonal` does spelling arithmetic only (transpose, distance, midi, chroma). Chord and scale formulas live in our
  own explicit catalogs (`theory/chords.ts`, `theory/scales.ts`).
- Every computed note carries its spelled name and its degree, so the UI never re-spells anything.

## Theory conventions

- **Strings:** string 1 = high E, string 6 = low E. Tunings are listed low to high. Frets are absolute in the
  engine; the UI shows them relative to the capo. 22 frets by default, 24 as an option.
- **Fret lists** always run from the low string to the high one. A whole chord is a chart (`x32010`); frets on some
  of the strings name them: `strings 4-3-2: 10 9 8` (`stringFrets` in `theory/voicings.ts`). String sets are named
  the same way (4-3-2).
- **Spelling:** a note is always spelled by transposing a root by an interval, never looked up from a pitch class
  when a key or chord is known. F major has Bb, D major has F#. Double accidentals are kept (Cdim7 = C Eb Gb Bbb,
  E7#9 = E G# B D F##). With no key context, name notes with sharps (flats as a toggle).
- **Labels:** degree mode `1 b3 5 b7 9 #11 13`; interval mode `R m3 P5 m7 M9`.
- **Reference root:** chord in focus (Chord Lab, Triad Trainer, Soloing target lane) → measured from the chord
  root. Scale or melody in focus → measured from the key tonic. Soloing Gym gets a toggle.
- **Keys offered:** C G D A E B F# Db Ab Eb Bb F, plus their relative minors.
- **Nashville numbers:** a bare number is a major chord ("2" in C = D major). `-` minor, `°` diminished,
  `ø` half-diminished, `+` augmented. Any Chord Lab quality may follow (`4maj7`, `2-7`, `5sus4`). `1/3` is a slash
  chord (bass on the 3). Accidentals (`b7`, `b6`) are measured from the tonic's major scale.
- **Roman numerals:** case gives the quality (I major, ii minor), `°` `ø` `+` as above, `V/V` is a secondary chord.
- **Minor songs** are numbered from the relative major (6- is home) by default; numbering from the minor tonic is
  supported. The Harmony Lab numbers a minor key from the relative major, with a toggle that renumbers from the
  minor tonic (6- 4 1 5 ↔ 1- b6 b3 b7).
- **Chart syntax:** each number is one bar; `(6- 4)` shares one bar. Pushes, diamonds, repeats and saved charts
  come with Song Workshop (Phase 8).
- **Chord formulas:** 11 = 1 5 b7 9 11 (no 3rd). 13 = 1 3 5 b7 9 13 (no 11). Voicings may omit the 5th first,
  then the root (only when asked for rootless).
- **Playable voicing:** fretted notes fit in 4 frets (max − min ≤ 3, open strings excluded), at most 4 fingers
  (a barre on the lowest fret counts once), at least 3 strings, at most one muted string between played strings, pitch rising with the strings (no
  crossings or unisons, so the lowest string is the bass).
  Wider stretches only when asked.
- **Voicing types:** drop 2 and drop 3 (4-note voicings), shell (root + 3rd + 7th or 6th), open (uses open
  strings, frets 0 to 4), triad + extension (triad plus one color tone).
- **Triads:** close position on 3 adjacent strings: sets 3-2-1, 4-3-2, 5-4-3, 6-5-4. The inversion is named by the
  lowest note. Triads are exempt from the 4-fret voicing limit: root-position diminished triads on sets without
  the B string span 5 frets (C dim 15-13-11), and the SPEC triad target needs every one of them.
- **Voice leading:** pick the voicing with the least total semitone motion; ties go to the smallest largest single
  move, then the lower fret.
- **CAGED:** shapes are named after the tonic chord (major or minor shapes). Pentatonic boxes are 2 notes per
  string; box 1 starts on the root on low E and is the E shape, then D, C, A, G going up the neck. A 7-note scale
  position is the scale notes in a 5-fret window starting one fret below the CAGED shape (frets 0 to 4 at the
  nut), each pitch once, placed on the highest string that reaches it, so open strings win at the nut (open C
  uses the open B, not the G string's 4th fret). 3-notes-per-string has 7 patterns, one starting on each degree.
  CAGED assumes standard intervals.
- **Chord function:** tonic 1, 3-, 6-; subdominant 2-, 4 and borrowed 4-, b6, b7; dominant 5, 7° and secondary
  dominants.

## Color by interval

One color always means one interval, everywhere. Color is never the only cue: the marker shape and the label
always come with it.

| Degree                         | Color         | Marker  |
| ------------------------------ | ------------- | ------- |
| Root (1)                       | Red           | Square  |
| 3rd (3, b3)                    | Amber         | Circle  |
| 5th (5)                        | Blue          | Circle  |
| 7th (7, b7, bb7)               | Purple        | Circle  |
| 9th (2, 9)                     | Teal          | Diamond |
| 11th (4, 11, #4, #11)          | Green         | Diamond |
| 13th (6, 13, b6, b13)          | Pink          | Diamond |
| Altered (b5, #5, b9/b2, #9/#2) | White outline | Ring    |

- Colors go by spelling: the degree number picks the family; only b5, #5, b9 (= b2) and #9 (= #2) are altered.
- The ring outline is white on the dark theme and dark on the light theme.
- On the neck, ring markers are filled with the page background, so they read on rosewood and maple alike.
- Chord function (tonic, subdominant, dominant) uses a separate muted palette, only on progression timelines,
  never on fretboard markers.
- Where a marker doesn't write its degree (note names, dots, hidden), it carries a small ink bar: 3rd and 9th `\`, 5th
  and 11th `—`, 7th and 13th `/`. A dashed ring is an overlap, a solid ring a note heard live.
- Source of truth: `src/ui/interval-colors.ts` plus the tokens in `src/index.css`.

## Display defaults

- The look is "Engraved" (chosen 2026-12-17): engraving ink on paper (light theme, "Paper") and white engraving on a
  black plate (dark theme, "Plate"); a theme setting picks System, Paper or Plate. The interface is ink only: black,
  two greys, hairline rules, 2 px corners. The only hue anywhere is an interval color. Heavy ink marks where you are,
  fine diagonal hatching marks what is done, boxed rehearsal letters mark sequence. The session is drawn as one
  engraved staff (a measure per block, as wide as its minutes). Design record: `PRODUCT.md`, `DESIGN.md` and the
  surface brief in `.impeccable/surfaces/`.
- Build pages from the `src/ui` components (Button, IconButton, Chip, Kbd, Segmented, Select, TextInput, Toggle,
  Panel, Page, Sheet, Staff, Mark, Stepper, Verdict, Readout, Meter, MicOff, Icon, Disclosure, Actions) and the
  tokens in `src/index.css`; no inline copies of a button's look. One primary (black) action per screen, the →
  action when there is one. Only the primary button and the cover band are filled black; a selected choice (chip,
  segment, bar) is a 2 px ink box with extrabold text. Keycaps (`kbd`) show the key or pedal for an action instead
  of "(Space or →)" text. Drill settings fold below the drill in a `Disclosure` that names their current values.
- Type: Atkinson Hyperlegible Next (self-hosted, OFL) for everything, plus a Noto Music subset for ♭ ♮ ♯.
  Display text uses real accidentals via `music()` (`src/ui/music.ts`); the engine keeps ASCII. Icons are our own
  SVG set (`src/ui/icons.tsx`), never text glyphs.
- High E on top, like tab. Left-handed mode mirrors the neck.
- Hint fade has four levels: full labels, dots, ghosted dots, hidden.
- Tab plus degrees by default; standard notation as a toggle. Tabular numerals for numbers and degrees.
- Main practice screen: an Android phone in Chrome, portrait. Laptop and iPad still work. Check every phase at phone
  size (Playwright `devices['Pixel 7']`, portrait and landscape).
- Phone layout (below `md`): the page scrolls as a whole. A sticky black cover band (page name, Mic with a live
  level, the Neck settings button), a bottom tab bar (Today, Solo, Harmony, Ear, More; More lists every page), the
  neck sticky just above the tab bar, and Mic and Neck settings as bottom sheets. Short landscape screens (≤ 500 px
  tall) hide the tab bar and put a Menu button in the band; there the neck scrolls with the page (sticky, it would
  cover the task), and a Today session's band and pedal bar take one row each. During a Today session the session
  owns the screen.
- Laptop and iPad landscape (`md` and up): the cover band across the top, a page rail on the left (Practice,
  Fretboard, Tools), the task first and its settings below it, the fretboard full width along the bottom. Sheets open
  as popovers under the band.
- An upright screen under 1024 px (an iPad in portrait) uses the phone's scrolling neck strip (`strip:` in
  `src/index.css`).
- Label mode and hint level live in the Neck sheet with the other neck settings; the board shows only a caption.
- Routes: `/today`, `/course`, `/songs`, `/ideas`, `/transcribe`, `/studio`, `/chords`, `/triads`, `/scales`, `/harmony`, `/solo`, `/ear`, `/tuner`, `/rhythm`,
  `/notes`, `/vocab`, `/technique`, `/journal`, `/progress`; `/` opens Today.
- Shared fretboard settings (label mode, hint level, tuning, capo, frets, left-handed, board, theme) live in one Zustand
  store persisted to localStorage (`src/ui/settings.ts`). Dexie arrives in Phase 2 for practice data.
- Chord charts, drill frets and fret numbers count from the capo (`chart(v, capo)`); a capo'd "open" note sits
  behind the capo bar.
- Finger numbers: one finger per fret from the spotlight window (or the shape's lowest fret); notes beyond that
  4-fret reach get no number. Open strings show 0.
- Keys: Space and arrows drive every drill and step-through, so a page-turner pedal works. Keys go to the drill except
  in a text field, an open sheet or a control reached with Tab. A held key counts once (↑ and ↓ tempo repeat).

## Guardrails (hold in every phase)

- **Copyright:** no song tabs, lyrics, recordings or album art. Every lick, phrase and backing part is original.
  Artist names only as style descriptions in lesson text, never branding, images or likeness. Imports only of
  files the user owns.
- **Theory correctness:** every theory function has unit tests. Spell notes correctly for the key. Check chord
  spellings against a hand-written reference table in the tests.
- **Audio timing:** schedule on the AudioContext clock, never `setTimeout`. Analysis runs in AudioWorklets or Web
  Workers. Never block the main thread during playback.
- **Accessibility:** never color alone; every label toggles; full keyboard and pedal control; respect reduced
  motion.
- **Local-first:** works offline after the first load; no account; data stays on the device unless exported.
- **Code quality:** TypeScript strict, small focused components, no giant component files, ESLint and Prettier
  clean, tests passing at every commit.
- **Process:** small commits per feature; update this file when a decision is made; ask before heavy
  dependencies; ask Matt about unclear teaching choices.
- **Tone:** encouraging and plain. Honest progress, no guilt mechanics, no confetti.

## Decision log

- **2026-12-09** Numbers: a dominant 7 on 5 is stored as `57`; the UI shows the suffix as a superscript.
- **2026-12-09** Kickoff Q&A. Chord views measure colors from the chord root, scale views from the key. Altered
  colors go by spelling. Voicings fit in 4 frets. Phase 0 ships a throwaway inspector page with Vercel previews.
  Scale and Mode Explorer joins Phase 1 (the spec gave it no phase). Fretboard Studio live mode and Triad Trainer
  mic checking move to Phase 2. Pass thresholds start at ±20 cents and ±30 ms, tuned with Matt later. The 8
  backing styles count worship/pop (4/4 and 6/8) as one. Sung phrases compare pitch class and contour, not
  octave.
- **2026-12-10** Phase 0 approved as is; PR 1 merged to main so Vercel production serves the app (`vercel.json`
  sets the Vite framework and an SPA rewrite).
- **2026-12-10** Phase 1 plan. Click-to-hear is a built-in Web Audio Karplus-Strong pluck (no new dependency);
  drones are two oscillators (root and 5th) through a lowpass. Tone.js comes with the metronome in Phase 2, sampled
  instruments in Phase 3. All four extras ship in Phase 1: the voice-leading view, embellishment mode, mode colors
  over a drone, drag-to-play paths and the overlap view. Triad drills are self-graded until mic checking (Phase 2):
  Space reveals, right arrow = got it, left arrow = missed; scores last for the session only.
- **2026-12-10** Mode colors order the modes bright to dark: Lydian, Ionian, Mixolydian, Dorian, Aeolian,
  Phrygian, Locrian. Each step flattens one degree, and the view rings it.
- **2026-12-10** Embellishment mode defaults to the chord's parent scale on its root, and can be changed: major,
  6, maj7, sus, add9 and aug → major; dominant 7, 9, 11, 13, 7#9, 7b9 → Mixolydian; minor, m7, m9 → Dorian; dim,
  dim7, m7b5 → Locrian. Teaching default for Matt to confirm.
- **2026-12-10** Phase 1 merged (PR 2) at Matt's ask before the guitar test; he runs the checklist when he has a
  guitar in hand, and those fixes come first when he does.
- **2026-12-10** Roadmap changes from the research report (`reports/What guitar players want from apps.md`).
  Phase 2 also takes:
  - Saved drill attempts (Dexie, moved up from Phase 6).
  - Mic trust rules: "not sure, try again" instead of "wrong", the heard note and cents on screen, and self-grading
    kept as an override.
  - The constant-motion trainer plus an early/late timing readout (moved up from Phase 7).
  - A timed find-the-note drill checked by the mic.

  A thin Today screen follows as Phase 2.5: a fixed routine of existing drills, driven by Space or the pedal, plus a
  calendar that never shows broken streaks. The default session is 20 minutes during re-entry (SPEC's 40 is the step
  up). The set-list builder stays on the ideas list.

- **2026-12-10** Phase 2 plan.
  - Audio scheduling:
    - Our own lookahead clock schedules every sound on `ctx.currentTime`.
    - Tone.js waits for Phase 3, where backing tracks decide whether it takes over the transport.
  - Mic analysis:
    - One AudioWorklet runs pitch (`pitchy`, McLeod), level, onsets and chroma (`fft.js`), all on the audio clock.
    - Input uses `getUserMedia` with echo cancellation, noise suppression and auto gain off.
    - Input channels are summed, and the AudioContext uses `latencyHint: 0`.
  - Trust rules: the mic can pass an answer, never fail it. Messages are "Heard it", "Right note, N¢ sharp/flat",
    "Heard X, expected Y" and "Not sure, try again". A miss comes only from the player (← or Missed).
  - Thresholds: a note matches at the same MIDI within ±20¢. A hit is on time within ±30 ms after calibration.
  - Latency calibration: play along with 16 clicks at 80 bpm and take the median offset (retry if the spread is over
    25 ms). The result is stored per device in the settings store.
  - Attempts live in Dexie (`src/data/db.ts`). Storage persistence is requested, and JSON export ships now; import
    comes in Phase 9.
  - Page Down and Page Up act as → and ←.
  - New routes: `/tuner`, `/rhythm` and `/notes`.
- **2026-12-10** Phase 2 build notes.
  - Timing scores want headphones or an interface: through speakers the mic also hears the click itself. The
    Rhythm page says so; gating onsets on the click's echo is a later fix.
  - Calibration also fails when the median hit is over 15 ms ahead of the clicks (a round trip can't be negative).
  - Clipping is judged per input channel, before the channels are summed.
  - Constant motion defaults to strums on every 16th with a muted scratch on 2 and 4, clicking on 2 and 4.
- **2026-12-10** Phase 2 merged (PR 3) at Matt's ask before the guitar test, like Phase 1.
- **2026-12-10** Phase 2.5, Today v0.
  - Routine (groove-heavy, 20 minutes): Tune 1, Constant motion 5, Find the note 4, Climb the key 4, Find triads 4,
    Reflect 2. The 40-minute choice doubles every block. The length is saved in the settings store.
  - Rotation: one key per week around the circle of fifths (`MAJOR_KEYS` order). Weeks start on Monday, counted
    from Monday 2026-12-07, which is C. The Climb block's string set changes daily (1-2-3, 2-3-4, 3-4-5, 4-5-6).
  - Running a session:
    - Each block runs on a timer. While it runs, its drill owns Space and the arrows (so the pedal drives the
      drill).
    - When the time is up, a soft pluck sounds and the drill gives way to a "Next" card. Space starts the next
      block. Pause, Next block and End session are buttons.
    - Start also turns the mic on. If the mic fails, the drills stay self-graded.
  - Calendar: the last 12 weeks. A day counts as practiced when it has a session block or any saved attempt. It
    only says what happened ("5 of the last 7 days · 14 of the last 30"): no streak, no "missed", no reset.
  - Sessions: a Dexie table (schema v2), saved after every block, so a session stopped halfway still counts. The
    reflection is one line plus a 1–5 rating.
  - Baseline: no separate test. The attempts saved from day one are the baseline, and Today shows them as
    information ("Find the note: median 2.4 s"), never as a reward.
- **2026-12-10** Phase 2.5 merged (PR 4) at Matt's ask before the guitar test.
- **2026-12-10** Phase 3 plan (Harmony Lab at `/harmony`).
  - Sound: drums, bass and keys are synthesized in Web Audio (no samples, no new dependency, offline). Samples can
    come later behind the same note calls. No Tone.js.
  - Backing tracks are built one bar at a time from step patterns (original) on our lookahead clock. Key, chords,
    style, tempo and part mutes are read at each bar, so changes land on the next bar.
  - The 8 styles: slow blues 12/8, shuffle, funk, worship/pop 4/4, worship/pop 6/8, ballad, neo-soul, country
    boom-chick.
  - Minor-key numbering and the split-bar chart syntax as in Theory conventions.
  - Progression ear mode (hear a progression, type the numbers) moves to Phase 4. Today's routine is unchanged;
    backing tracks join Today with the application block.
- **2026-12-10** Phase 3 build notes.
  - The chart is always typed in Nashville numbers; Roman numerals are a display toggle.
  - Picking a style (or a library progression) also sets that style's tempo. Library charts are written from the
    relative major and renumbered when a minor key counts from its own tonic.
  - While the chart text doesn't parse, the band keeps looping the last chart that did, and the error names the bar.
  - Function shows on the timeline and the key's chord row as a muted top border plus a T/S/D letter; an arrow marks a
    dominant that resolves to a tonic.
  - Clicking a chord in the key's row plays it and adds it to the chart. Clicking a bar while stopped plays it and
    puts its chord tones on the neck; while playing, the neck follows the band.
  - The capo line offers the capos that turn the key into open shapes and sets the shared neck capo.
- **2026-12-10** Phase 3 merged (PR 5) at Matt's ask before the guitar test.
- **2026-12-10** Phase 4 plan (Ear page at `/ear`: Degrees, Intervals, Sing to fret, Call and response,
  Progressions).
  - Today: Drone degrees (4 min, the week's key) replaces Find triads; triads stay in Climb the key.
  - Drone degrees: hear the degree over the drone, name it (keys 1–7), sing it against a cents meter, play it; the
    neck reveals it last. Intervals follow the same steps (sing and play the second note).
  - Sing to fret: notes show as sung (nearest semitone, named as a degree of the key, altered ring when out of the
    key); a Snap to scale toggle pulls them to the nearest scale tone. A hide-the-neck toggle is hum then play.
  - Call and response: a 4-bar cycle of call, sing it back, call, play it back, over drums only (no bass or keys to
    confuse the mic), with the tonic plucked on the count-in. Both answers score pitch (any octave) and timing.
  - Chromatic degrees are named 1 b2 2 b3 3 4 #4 5 b6 6 b7 7, spelled from the key.
  - A sung note counts once it holds 120 ms within a semitone band, so vibrato stays one note. It matches at the same
    pitch class within ±20¢ of its median, any octave. Sung timing uses a ±80 ms band (a voice starts softly);
    played timing keeps ±30 ms.
  - Mic gate: over a drone, a note counts only when the input is 8 dB above the level measured just before the
    prompt, so the mic never takes the drone or the app's own prompt as an answer.
  - Call phrase levels (generated, so original), minor pentatonic by default, major pentatonic as a choice; phrases
    end on 1 or 5:
    1. 2 notes in quarters, one bar.
    2. 3 notes, quarters and 8ths.
    3. 4 notes in 8ths, up to a 6th.
    4. Two bars, 5–6 notes, up to an octave.
    5. Two bars, syncopated 8ths and 16ths.
    6. Adds chromatic passing notes (b5, 3).
  - Progression ear levels: 1 = 1 4 5; 2 adds 6-; 3 adds 2- 3-; 4 adds b7, b6, 4-. Four bars, starting on 1.
  - A typed or clicked answer is saved with source `answer` (neither the mic nor a self-grade).
- **2026-12-11** Phase 4 merged (PR 6) before the guitar test, like the earlier phases.
- **2026-12-11** Phone first (Phase 4.5), before Phase 5. Matt practices mainly on an Android phone in Chrome, with an
  acoustic or an amp heard through the phone mic and Bluetooth headphones.
  - The neck on a phone is a sideways strip drawn about 1:1 (markers about 26 px), 150–190 px tall; swipe to move along
    it. It scrolls itself to the notes in play (or the drill's window) when they fit on screen, and stays where you
    left it when they span more (whole-neck views).
  - Touch: tap a note to hear it, drag across strings to play a path, swipe sideways to scroll. A swipe never plucks.
  - On a phone, labels and hints are two compact selects in the board. Touch targets are at least 44 px; option rows
    that don't fit scroll sideways as chip rows.
  - The screen stays on while the app is open, from the first tap (wake lock, retaken when you come back). A neck
    setting turns it off.
  - Install: a web manifest (standalone, starts at `/today`) makes Chrome's ⋮ menu → Install app work without a
    service worker. Offline support stays in Phase 9.
  - Bluetooth headphones add delay: recalibrate with them on. If the Mic panel shows the headset as the input, pick
    the phone's mic (a Bluetooth mic drops the headphones into call mode).
  - iPhone fixes (the silent switch) wait until there's an iPhone to test on.
- **2026-12-11** Phase 4.5 merged (PR 7) at Matt's ask, before the phone test.
- **2026-12-11** Phase 5 plan (Soloing Gym at `/solo`). The phone tab bar becomes Today, Solo, Harmony, Ear, More (Studio
  moves to More).
  - Band: the Gym shares the Harmony Lab settings (key, chart, style, tempo, mutes). Chart text is edited on the Harmony
    page.
  - Target lane: the current chord's tones in a chosen position (whole neck or one of the key's five boxes, box 1 by
    default). In the last beat before a change the next chord's 3rd and 7th show as ghosts (3rd and 5th for a triad).
  - Grid: the style's own steps and swing (triplets for the shuffle and 12/8). Strong beats are 1 and 3 (1 in 2-beat
    bars). Notes are timed at the pick attack minus the calibrated latency; timing is scored only once calibrated.
  - Landing: the note sounding at a change's downbeat (picked within one grid step of it, or held through it) is a
    chord tone of the new chord.
  - Note roles: chord tone; scale tone = the key's scale, the key's blue notes (b3, b5, b7) and the current chord's own
    scale (the Embellish mapping); everything else is outside.
  - Review: a piano roll over the changes. Notes keep their interval color from the chord of the moment; chord tones
    are filled, scale tones hollow, outside notes get the ring. Playback is the recorded take with the band re-played
    under it in sync. A best-moment marker (the 2 bars with the most landed changes and strong-beat chord tones) and an
    overplaying flag (4 bars with no rest of a beat).
  - Takes: the mic audio is captured on the audio thread; the last 3 stay in memory as 16-bit audio. Saving
    recordings waits for the Phase 6 journal.
  - Grading: the mic can pass a take, never fail it; otherwise → got it, ← missed. Saved as `solo-<card>` attempts.
  - Ten cards: three notes, one string (self-graded: the mic can't tell strings), chord tones with the 3rd on beat 1,
    guide tones, one note rhythm, space (2 on, 2 off), motif (repeat, transpose, displace, invert, extend),
    enclosures, bends to pitch (±20¢ of a chord tone), dynamics (soft bars 1–2, loudest at 7, easing at 8).
  - Today: a 4-minute Solo block. The 20-minute routine is Tune 1, Constant motion 4, Find the note 3, Climb the key 3,
    Drone degrees 3, Solo 4, Reflect 2. The block uses the week's key, alternates a 12-bar blues and 1 5 6- 4 by day,
    and rotates the card daily.
- **2026-12-11** Phase 5 build notes.
  - A take keeps the band it started with (key, chart, style, tempo); changes land on the next take.
  - The Gym's note gate is 8 dB over the 10th percentile of the input level in the count-in's first second, so
    noodling during the count-in doesn't raise it. Notes from the count-in don't count, except a pickup within one
    grid step of the first downbeat.
  - Positions put each pentatonic box at its lowest place on the neck. On a phone, a drill window wider than the
    screen scrolls into view from its lowest fret.
  - Today's Solo block uses the Gym's position, labels and card options; its tempo starts at the style's and can be
    changed in the block.
- **2026-12-11** Phase 5 merged (PR 8) at Matt's ask, before the guitar test.
- **2026-12-11** Phase 6 splits in two. Phase 6 is the session engine; Phase 6.5 brings curriculum stages and
  capstones, a short re-entry check (about 12 minutes, run like a session, that suggests a stage Matt can change), the
  journal page with recordings, weekly review and progress views.
- **2026-12-11** Phase 6 plan (session engine).
  - Pedal: designed for 2 buttons (→ and ←, or Page Down and Page Up). → is the main action (start, next, got it); ←
    is the other one (show the answer, missed, hold). Space and the number keys still work on a keyboard.
    - Triads, Find the note and review cards: → got it; ← shows the answer, a second ← is missed.
    - Ear drills: at the name step → plays the prompt again and ← is "not sure" (shows the name); at the sing and play
      steps → got it, ← missed; when done → next.
    - Solo and Create: → starts a take, → stops it, then → got it or ← missed.
    - Constant motion and the gap click: → starts and stops. Reflect: ← and → set the 1–5 rating.
  - Hands-free: when a block's time is up its take stops; a take that still needs a grade is graded on the time-up
    card (→ or ←). The next block starts by itself after a 5-second countdown (→ now, ← holds it). Reflect ends the
    session by itself when its time is up. Drills with a band or a click start on their own.
  - Lengths 20, 40 or 60 minutes:

    | Block         | 20  | 40  | 60  |
    | ------------- | --- | --- | --- |
    | Tune          | 1   | 1   | 1   |
    | Groove        | 4   | 4   | 7   |
    | Review        | 3   | 3   | 5   |
    | Fretboard map | –   | 4   | 6   |
    | Ear and voice | 4   | 7   | 10  |
    | Vocabulary    | –   | 6   | 9   |
    | Application   | 6   | 10  | 15  |
    | Create        | –   | 3   | 5   |
    | Reflect       | 2   | 2   | 2   |

    SPEC's 20-minute days keep groove, ear and application; a 3-minute Review keeps spaced repetition daily.

  - Blocks: Groove alternates Constant motion and the gap click by day. Fretboard map is Climb the key (the week's key,
    the day's string set). Ear and voice rotates Drone degrees, Intervals and Sing to fret, repeating yesterday's
    drill when it was under 80%. Vocabulary is Call and response until Phase 7's licks. Application is the Solo block.
    Create records one original phrase over a one-chord vamp in the week's key, ungraded.
  - Tempo ladder (constant motion, gap click, call and response, solo): the first time starts at 60% of the target;
    +4 bpm after 3 clean reps, −8 bpm after 2 unclean reps in a row. A session starts at the last tempo, 8 bpm under it
    when the last session was under 80%. Targets: constant motion 100, gap click 90, call and response 100, solo the
    style's tempo.
  - A groove rep is 8 bars, clean when 80% of the hits land within ±30 ms (after calibration). A clean rep is saved as
    a mic pass; any other rep is saved as `unsure`, never as a miss, and only moves the ladder. Without calibration
    reps are `unsure` and the tempo stays put.
  - Hint fade (Climb the key and the solo lane, in Today): full → dots → ghosted → hidden once the last 20 attempts at
    a level are 90% right; back one level when the last 10 fall under 70%. Attempts record their hint level.
  - Spaced repetition with `ts-fsrs` (named in SPEC). Decks: fret notes (frets 0–12), chord formulas (Chord Lab's
    qualities), degrees by ear (12 chromatic degrees over the week's drone), progressions (hear it, ← shows the
    numbers, → got it). Ratings are Good or Again. 8 new cards a day, introduced in order: natural notes on strings 6
    and 5 first; triads, then 7ths, then extensions; degrees 1 5 3 4 6 2 7 then the chromatic ones; progressions by
    ear level.
  - Recordings: every Solo and Create take is saved in IndexedDB with its band and analysis, as mono 16-bit audio at
    24 kHz. A star keeps a take; unstarred takes go after 14 days, except the first and latest of each drill. Browsing
    them comes with the 6.5 journal.
  - Today: a guitar choice (electric or acoustic) at Start is saved on the session (the technique swap is Phase 7).
    One free-play day a week (Saturday by default, changeable): the band and the recorder, no scoring, with "Run the
    routine anyway". Burst mode waits for Phase 7's licks.
- **2026-12-11** Phase 6 build notes.
  - The day's goal is the Solo block's goal. Start works with → as well as Space.
  - A review card missed in the block comes round again at the end of the queue.
  - The free-play day uses the Gym's band (the Harmony Lab settings); a saved take counts the day as practiced.
  - Phase 4's Call and response and Sing to fret saved a wrong mic answer as a miss; they now save it as `unsure`.
- **2026-12-17** Drill fixes.
  - String sets are named low string first (3-2-1, 4-3-2, 5-4-3, 6-5-4; SPEC's 1-2-3 … 4-5-6), like every fret list.
  - A page's tab or mode is in the URL (`?tab=`), with the page's last tab as the fallback (`src/ui/useTab.ts`).
  - Errors are ink text with a leading ✗, never an interval color.
- **2026-12-17** Phase 6 merged (PR 9) at Matt's ask, before the guitar test.
- **2026-12-17** UI overhaul first. Phase 6.5 is a complete overhaul of the look (Matt asked for "professional and
  enhanced", an entirely new look). The curriculum, re-entry check, journal, weekly review and progress views move to
  Phase 6.6. Capstones there pass by a mic pass or Matt's own grade after listening back.
  - Three directions were sketched (Engraved, Pedalboard, Material 3); Matt picked Engraved (see Display defaults).
  - Chord function on timelines is shown by the T/S/D letter and rule weight, not hue (Engraved keeps hue for
    intervals). The old neck default (rosewood) becomes the engraved board; rosewood and maple stay as choices.
  - Session bugs fixed with it: leaving Today asks first, Pause silences the band and click, End asks first.
- **2026-12-18** Overhaul review fixes.
  - Today's Tune block: → (Tuned) goes to the next block; ← does nothing there.
  - Nashville numbers on screen go through `NumberLabel` (a chart through `ChartLabel`): the minor sign is a raised
    minus (6⁻), qualities are raised (5⁷). Typed chart text and plain-text places (select options) stay ASCII.
  - Every drill's → and ← buttons carry their keycap, on touch screens too (it names the pedal). A primary button
    with a keycap has no play icon.
  - Pause cuts a take in progress short: its readout and recording stay, but it is never graded (no attempt saved,
    no tempo move), and → after resume starts a new take.
  - The pedal bar names what each foot does right now: a drill publishes its live actions (`usePedal`), and the
    Session's own table covers only the blocks that publish none.
- **2026-12-19** Phase 6.5 merged (PR 10) at Matt's ask, before the guitar test. Phase 6.6 (curriculum stages and
  capstones, the re-entry check, journal, weekly review, progress views) is next, planned with Matt first.
- **2026-12-20** Phase 6.6 plan (curriculum, re-entry check, journal, weekly review, progress).
  - The stage picks the material: Climb, Review, Vocabulary and Solo draw from it; Groove, Ear and voice and Reflect
    run daily at every stage. Every page stays open at every stage; the stage only shapes Today.

    | Stage                     | Keys    | Climb     | Review adds          | Ear set     | Solo charts                       | Solo cards                            |
    | ------------------------- | ------- | --------- | -------------------- | ----------- | --------------------------------- | ------------------------------------- |
    | 2 Re-map the neck         | circle  | triads    | fret, triad formulas | chord tones | 1 4 5 1, 1 5 6- 4                 | chord tones, three notes              |
    | 3 Pentatonic and blues    | A E G   | boxes 1–5 | degrees              | blues       | 12-bar, slow 12-bar               | bends, space, one string, three notes |
    | 4 Numbers and chord tones | circle  | triads    | progressions         | major       | 1 5 6- 4, 2- 5 1, 1 6- 2- 5       | chord tones, guide tones, enclosures  |
    | 5 Rhythm-lead hybrid      | E A D G | triads    | –                    | major       | funk vamp, 1 6- 2- 5              | one note rhythm, dynamics, space      |
    | 6 Color                   | circle  | boxes 1–5 | 7th and 9th formulas | chromatic   | borrowed, secondaries, Mixolydian | motif, enclosures, guide tones        |
    | 7 Your own voice          | circle  | triads    | –                    | chromatic   | his Harmony Lab chart             | motif, space                          |

    Stages 5 and 6 stay thin until Phase 7's licks and technique.

  - Capstones (saved as `capstone-<n>`) pass by a mic pass or Matt's grade after listening back:
    - Capstone 2: G C D G voice-led on each of the 4 sets, a click at 80 bpm, one chord per bar (16 bars); mic:
      every chord heard.
    - Capstone 3: 3 choruses of the slow 12-bar blues in A; mic: 80% of the changes landed.
    - Capstone 4: name a level-2 progression by ear, then solo over it with the chord-tones card; mic: the card's
      check.
    - Capstone 5: 16 bars comping over the 6/8 ballad; mic: 80% of strums within ±30 ms (after calibration).
    - Capstone 6: an original 16-bar solo over Borrowed 4-; mic: 80% of the changes landed.
    - Capstone 7: a recorded original piece of 16+ bars over his own chart; his grade only.
  - Capstone day is Friday (or the next session after it): the Application block becomes the capstone until it
    passes; the stage panel can start it any time. A pass offers the next stage; Matt confirms (→ Move up, ← Not yet).
  - Re-entry check (about 12 minutes, on the Session runner): Tune 1, Gap click 2, Find the note 2, Triads 2,
    Pentatonic box 2, Drone degrees 2, Sing-match 1. It suggests stage 2, 3 or 4 (never higher), which Matt can
    change, and can be rerun from the stage panel. Open stage = max(placed, 1 + highest passed capstone).
  - Skill map: seven areas (fretboard notes, triads, ear, audiation, soloing, numbers, groove), mastery 0–100 where
    100 means SPEC's success target is met.
  - Weekly review (Monday to Sunday): what improved, what is stuck, minutes and days; it suggests next week's focus
    from what is stuck, Matt can rewrite it, and the routine leans toward it.
  - New pages `/journal` and `/progress` (Practice group). The JSON export also carries the settings store.
- **2026-12-21** Phase 6.6 build notes.
  - The check needs mic-timed finds to suggest stage 3 or 4; self-graded answers alone place stage 2.
  - The box climb is the minor pentatonic on the key's tonic (12 steps: string 6 to 1 and back), saved as
    `scales-box`. Teaching default for Matt to confirm.
  - A "Not yet" on the next-stage offer is remembered per stage (settings `declined`); the stage can still be changed
    in Practice settings.
  - The Monday card shows last week's review only when last week has a day played; it goes once a session starts or
    the focus is set. Review and focus lines are display text (`music()`), so ♭3 shows as a glyph.
  - Capstone takes save as `capstone-<n>` like attempts. Takes made over a band replay with it in the journal and on
    Progress; capstone 2's run has no band and replays as audio alone. Capstone 5 is graded by ear until latency is
    calibrated.
  - Journal and Progress share one take player (`src/modules/journal/player.ts`). The fret heat map still assumes the
    lowest fret and no capo, as Find the note saves the note and string only.
  - Today's home reads the last 8 weeks of attempts plus every capstone try.
  - Capstone day runs the capstone once a week: from the capstone weekday to that Sunday until it is tried, or at the
    first session after it when nothing was played since; a first session before the capstone day never runs it.
  - Review decks: chord formulas split into `triad` (stages 2–5) and `seventh` (7ths then extensions, stages 6–7);
    card ids stay `formula:<quality>`. Drill names come from one place (`src/practice/drills.ts`).
  - A capstone take stopped before its last chorus is never a mic pass (Matt can still grade it); a passing capstone
    take is starred so pruning keeps it. The time-up card grades a capstone "Not yet", not "Missed".
  - Today's Start waits until the saved practice data has loaded. A first run (no stage) offers the check even on the
    free-play day.
  - Inside a running session block the pedal bar holds the screen's one filled button; a drill's own primary is drawn
    outlined (`PedalOwnsPrimary`, `src/ui/primary.ts`). The 44 px touch rule sits in the base CSS layer, so taller
    size utilities win.
- **2026-12-22** Phase 6.6 merged (PR 11) at Matt's ask, before the guitar test.
- **2026-12-22** Phase 7 plan (Depth: Vocabulary Builder at `/vocab`, lick mutator, Technique Lab at `/technique`,
  Rhythm Lab additions).
  - Today: the Vocabulary block becomes the lick. It opens with 2 minutes on the technique the day's lick uses (a bend
    meter for a bending lick, vibrato for a vibrato lick; Travis or fingerstyle on acoustic days), then the lick's next
    step. Call and response joins the Ear and voice rotation (Drone degrees, Intervals, Sing to fret, Call and
    response).
  - 30 original licks, written as tab in a home key and position and stored as degrees, so they move to any key and
    position: blues 10 (stage 3's core licks), Mayer-style 6, Tomo-style funk 5, country 4, neo-soul 5. Tags: style,
    scale, degrees, technique, the chord it fits, difficulty 1–3, stage.
  - Tab format (the catalog and Matt's own licks): six lines, high E on top, every step 3 characters, so a note's
    column is its time (a step is a 16th, or a triplet 8th when the lick says so). Lines are the same length (a
    multiple of 3, not counting the `e|` name or `|` bar lines) and every fret starts on a step: `7--5--` is two 16ths
    on one string. `7b9` bends fret 7 up to fret 9's pitch, `r7` releases, `~` vibrato, `x` muted; these may run into
    later steps on their own line. `h` hammer-on, `p` pull-off and `/` `\` slides go anywhere between a note and the
    next on its string (`10h12-`). A bend-release too long for the gap to the next note on its string can't be
    written as tab in that key (the notes still play and draw).
  - Five steps, saved as `lick-<id>-<step>`: slow (50%, mic checks the notes in order), three positions (the mic
    checks the notes; Matt confirms the position), three keys, in a solo (the Application take holds the lick's
    interval shape, or Matt's grade), a variation (a Create take, ungraded). The lick of the day stays until steps
    1–3 pass, then joins an FSRS `lick` deck (hear it, play it back). Burst mode follows the slow step: the two halves
    at target tempo with holds, then linked.
  - Lick audio is the pluck synth at 50, 75 or 100% on our clock; the neck lights each note as it sounds. Standard
    notation is a toggle drawn by VexFlow (approved by Matt), loaded only when the toggle is on.
  - Mutator: displace by an 8th or a beat, invert (mirrored, snapped to the scale), truncate, move to another chord
    (the last note lands on the nearest chord tone).
  - Technique: bends of a half, whole and 1½ steps pass within ±20¢ held 300 ms; vibrato rate and width against a
    target, wide and slow 50–100¢ at 4–6 Hz or narrow and fast 15–40¢ at 6–8 Hz (Matt to confirm). Saved as
    `tech-<id>`. The guitar picked at Start swaps the content: electric bends, vibrato, legato, rakes; acoustic Travis
    picking, fingerstyle arpeggios, thumb percussion, half bends, vibrato.
  - Rhythm Lab: swing 50–75%, meters of 2–7 beats with 6/8 and 7/8 groupings, a strum / scratch / rest grid with
    muting drills, a rush-and-drag histogram on the Rhythm page, 8 original comping patterns.
  - Stage material: stage 3 blues licks; stage 5 funk, country and Mayer double-stop licks, with double stops and
    embellishments (Travis on acoustic days); stage 6 neo-soul licks; stages 2 and 4 the easiest blues licks.
  - Data: Dexie v4 adds `licks` for Matt's own licks; the catalog lives in code.
- **2026-12-22** Phase 7 build notes.
  - In 6/8 and 7/8 the metronome's bpm counts 8th notes. Comping shares constant motion's "click on 2 and 4" setting;
    its shapes assume standard tuning.
  - Pitch tracks for bends and vibrato are fractional MIDI per analysis hop, split into picks at onsets (or a quarter
    second without a clear pitch). A bend is measured from the lowest pitch the pick settles on, so a released
    pre-bend counts. Vibrato width is scaled up for the pitch window's smoothing.
  - Technique Lab: the guitar choice is the shared `guitar` setting (Today's Start sets it too); every drill's notes are
    in the week's key. 6ths are played on strings 3 and 1 with string 2 muted. Palm muting is an extra electric drill
    (licks can be tagged `mute`). A click drill (Travis, thumb slap, palm muting) saves one graded attempt per take.
  - Vocabulary: a lick's target tempo comes from its style; step 3's three keys are the next three round the circle
    from its home key. Burst reps save as `lick-<id>-burst` (not one of the five steps; they move the burst tempo
    ladder). On screen the Mayer-style licks are labelled "Expressive pentatonic" (no artist name in the UI).
  - Today's lick: only on days with a Vocabulary block (20-minute days are unchanged). It plays in the week's key. Today
    loads every `lick-` attempt (not only 8 weeks). At stage 7 Matt's own licks join the pool, ahead of the catalog at
    each difficulty. Once step 3 passes inside the block, the keys step repeats for the rest of its time. The pedal bar
    reads "Then <lick>" during the technique minutes.
  - Application: a take holds the lick when its pitches contain the lick's exact semitone steps from any start (repeats
    merged). The lick's pitches are a bend's target (and its release), the top of a double stop, no muted notes. When
    the mic passed the card but not the lick, the time-up card grades the lick alone.
  - Create suggests one mutation of the lick, rotating daily (an 8th later, a beat later, upside down, first half, last
    half). Starring a take counts as the variation step (once per block).
  - Lick review cards (stage 3 up) are made due the day a lick is learned; they play the lick in the week's key at its
    style's tempo and the mic follows the notes. Vocabulary minutes count as soloing (the re-entry check's Sing-match
    as audiation); the skill map counts lick steps 1–4, not variations or burst reps.
  - Rhythm: on a phone the tabs read Click, Motion, Comping, Calibrate. Once latency is calibrated, a tab shows the
    rush-and-drag histogram instead of the timing strip (the latest hit's bar in heavy ink). Comping's neck always shows
    one chord's shape, the later chords as ghosts. Tab rows on a phone scroll out to the screen edge.
  - The mic takes no note as Matt's while the app's own lick playback still sounds (each played note's end, plus output
    latency and 0.3 s), on the Vocabulary page, in Today's lick steps and on lick review cards. Lick positions are
    labelled by their real fret span.
  - A technique try hears only picks that start after its grade or after the demo's end (+0.3 s), and a mic pass belongs
    to the try it was heard in. On a phone the Technique Lab picks the guitar and drill with two selects.
  - On a phone, Motion picks its drill with a select too, its how-to follows the buttons, and the technique drills that
    walk the neck (double stops, legato) spotlight the next step so the strip scrolls to it.
- **2026-12-23** Phase 7 review round: a code review, a design review against Engraved, three fix agents, and 40-minute
  pedal-only sessions (electric at stage 3, acoustic at stage 5) with every block saved.
- **2026-12-23** Phase 7 merged (PR 12) at Matt's ask, before the guitar test.
- **2026-12-27** Playtest: 100 simulated players in six groups (34 easy, 33 intermediate, 33 advanced; scripts with a
  fake mic, no real guitar). Their bugs are fixed in PR 13; `reports/Playtest notes.md` keeps what would make the app
  better. The rules those fixes set:
  - Pedal and ear drills: at the name step → plays the prompt and ← shows the name, saving nothing; then → is "I had it"
    and ← "Missed", saved as `self`. Nothing can be answered before the prompt has sounded. With the mic off, Today's
    Sing to fret becomes Drone degrees and Call and response becomes Intervals. The Blues ear set says b5; the chromatic
    set keeps #4.
  - Today's plan: a stage's first capstone waits for a capstone day at least 3 days after the stage began
    (`stageSince`). Groove alternates daily; an unsure answer never repeats an ear drill. Climb covers all seven chords
    from the lowest that fits, a new inversion every four days. Minor material in Db and Ab weeks is in C# and G# minor.
    Stage 7 licks: Matt's own, then the latest stage first.
  - Solo in Today: cards step daily, and the chart moves on once the cards have gone round. A lick joins only cards that
    leave the notes free, over a chart with its chord; every other pass the lick picks the chart. Three notes are 1 2 3
    over major charts and 1 b3 4 over blues and minor ones, unless picked by hand, and count from the key.
  - Grading a take: one question at a time (the card, then a lick the mic missed), and the buttons name it. The mic never
    passes a take with no notes, nor a card about changes on a one-chord chart; "only chord tones" means 90% of a chorus.
    A take keeps its starting key, card, options and mic. Capstone 7 can't be graded under 16 bars.
  - Create's vamp is the chord the lick fits, and the neck shows the lick's scale around the tab's frets.
  - Scales: a chord's suggested scale holds every chord tone (`PARENT` in `theory/solo.ts`; it replaces the 2026-12-10
    mapping for aug, 7b9, 7#9 and dim7). A note against the chord's own 3rd or 7th is outside, except the blue notes.
  - Harmony: a chord's function depends on where it goes next, measured from the song's own tonic whatever the numbering.
    Library charts carry a minor version or are hidden in minor keys. Charts also read Roman numerals. While a chart
    doesn't read, the page and the band keep the last one that did. `%`, `x2` and `N.C.` get a message, not support.
  - Names: black-key roots take the spelling with the fewest accidentals; ties go sharp for minor types, and an
    interval prompt's ties keep Db Eb F# Ab Bb. A heard note is named for the notes on show (`heardName`), with sharps
    only when there is no key. Double sharps show as ♯♯ (the font has no double-sharp sign).
  - Text with a chart in it goes through `ChartText` (`src/ui/NumberLabel.tsx`), a signed number through `signed()`
    (`src/ui/signed.ts`), so 0 has no sign.
  - Licks, comping and technique drills stay in standard tuning and say so in any other. Lick positions sit at or above
    the capo, keep every slur and octave, and add no whole-step bends on strings 4–6. Bends, slides and vibrato start on
    a fretted note. An inverted lick ends on a scale tone of its chord. Notation writes a bend at its target, with the
    fretted pitch as a grace note.
  - Skill map: an area gets a score only from 20 graded tries; the re-entry check shows raw counts. Untimed triads count
    half until capstone 2 is passed.
  - Session: a row is saved from the first finished block on, and its `at` names the block it is in until it ends. After
    a reload or a closed tab, Today offers to carry on in that block (→) or start fresh (←). The time-up card ignores
    both pedals for its first 0.7 s. An app left open overnight moves to the new day when it comes back into view.
  - Metronome: a tempo change takes over at the next beat (drills that count bars restart). The backbeat click exists
    only in 2, 4 and 6/8.
  - When saving fails, show `NOT_SAVING`, never the database's error.
  - "Skip to the drill" lands on a page's first `<section>`, so the task comes first. Tab rows wrap on wide screens and
    scroll on phones.
- **2026-12-27** Phase 8 answers from Matt: the course and the song tools both come in Phase 8, as a full college core,
  with its lessons inside Today, and alphaTab reads Guitar Pro files. He approved the six-step plan the same day ("merge
  it when finished and start phase 8"): one pull request a step, each ending in a stop for his feedback.
- **2026-12-27** PR 13 (playtest fixes) merged at Matt's ask, before the guitar test.
- **2026-12-27** Phase 8 plan, six steps: 8.1 course engine with levels 1 and 2; 8.2 Song Workshop (import through alphaTab,
  typed charts with sections, the first pieces, "comp this chart"); 8.3 transcription and Composition Pad; 8.4 levels 3–4;
  8.5 levels 5–6; 8.6 levels 7–8. The app says "college-level" and names no school, artist or song. Matt can pass a
  check on his own word after listening back, as with capstones.
- **2026-12-27** Step 8.1, the course (`src/practice/course.ts`, `src/modules/course/`).
  - Eight levels replace stages 2–7 everywhere: stage 2 → level 1, 3 → 2, 4 → 3, 5 → 4, 6 → 6, 7 → 8 (levels 5 and 7 are
    new). The settings store is v4 (`level`, `levelSince`, `later`), Dexie v5 (licks carry a level). Capstones keep the
    numbers they were saved under (`capstone-2` ends level 1). Log entries above this one say "stage".
  - A unit is a lesson (3–5 cards and a question), a daily drill and a check. All it remembers is saved attempts:
    `lesson-<id>`, `check-<id>`, and `unit-<id>` where no other drill's name fits. "Not yet" on a lesson's question is never a
    miss; the question comes back on recall days.
  - Two units run at once, one for the neck and one for the ear and time, each until it passes. A drill waits for its
    lesson. A check comes up after 3 days of its drill (or a week after the unit opened), one check a day, and again 2
    days after a try that didn't pass; a new lesson goes first. A unit open for 21 days may be set aside (`later`); the
    units that need it open, and it comes back when nothing else is left. The capstone waits until every unit is passed
    or set aside.
  - Minutes while a level has units under way (levels without units yet keep the Phase 6 table):

    | Block         | 20  | 40  | 60  |
    | ------------- | --- | --- | --- |
    | Tune          | 1   | 1   | 1   |
    | Lesson        | 2   | 3   | 3   |
    | Groove        | 3   | 4   | 6   |
    | Unit          | 4   | 6   | 9   |
    | Review        | 2   | 3   | 5   |
    | Ear and voice | 3   | 5   | 8   |
    | Reading       | –   | 4   | 6   |
    | Vocabulary    | –   | 4   | 6   |
    | Solo          | 4   | 8   | 10  |
    | Create        | –   | 4   | 4   |
    | Reflect       | 1   | 2   | 2   |

    A recall question takes 1 minute and the rest goes to the unit's drill; a check day has no lesson and gives its
    minutes to the check. At 40 minutes Reading and Create take turns; at 20, Reading takes Ear's block every other day.
    The ear check (33 questions) also takes Review's minutes at 20.

- **2026-12-28** Step 8.1 build notes (five builders, three reviewers).
  - `UnitBlock` runs any unit's drill or check (`UnitProps`) in Today and on `/course?unit=1.3&do=lesson|drill|check`:
    `LineUnit` (a written line over the click), `BandUnit` (chords and solos over the band), `CountUnit` (single graded
    items counted). A check saves one `check-<id>` attempt: `pass`, `miss`, or `unsure` when its block ended before a
    grade. After "Not yet" → leads to the unit's drill for the rest of the block. A lesson is never cut off by the clock;
    one skipped saves `unsure`, and a check that is up then goes first.
  - A unit's drill or check played with the mic off can be graded by hand; only capstones need the recording.
  - Today's rotations step by the days played (`turn`, days with a session), not the calendar's, so a player who comes
    every other day still meets every drill. The triad climb changes its string set and its inversion every day.
  - The mic can't tell bar 9 from bar 8, so 2.2's check always asks "Were you on the 5 chord every time?". 1.2's check
    names each chord's strings and inversion and hides the neck: finding the shape is the check.
  - A strum check leaves out the overtones of the notes it expects (shell chords scored under the mark without this). A
    slide from a half step into a chord tone lands the change. A note picked again and again counts as held. A short idea
    (under 6 notes) is "the same" by its notes, not by its ups and downs.
  - Reading lines keep to the notes the lesson shows until 4 clean lines are saved (checks always do); rhythm lines go up
    a grade every 4 clean lines. No dotted 8ths: no lesson teaches them yet.
  - Lessons are data (`src/practice/lessons-1.ts`, `lessons-2.ts`); a test checks what the cards claim against the theory
    engine, so a changed sentence needs its claim changed too. Level 2's lessons are all in A.
  - The scored level test (100 points over three days) isn't built: a level ends with its capstone.
  - `reports/Course outline.md` holds the outline of all eight levels, for steps 8.4 to 8.6.

- **2026-12-28** PR 14 (step 8.1) merged at Matt's ask, before the guitar test.
- **2026-12-28** Step 8.2 plan, Song Workshop (`/songs`, `src/theory/song.ts`, `src/modules/songs/`).
  - One song format for everything: files Matt imports, charts he types and the app's own pieces. Written bars with
    repeats and endings (`playOrder` plays them out), chords numbered from the song's own tonic, tracks as beats in ticks
    (960 a quarter). Shown numbers follow the Harmony Lab's minor-key setting.
  - `@coderline/alphatab` (1.9.0, approved by Matt) only reads the file and loads only on import; our own clock, pluck,
    band and tab play and draw it. A file never leaves the device: the song is saved in Dexie v6 (`songs`) and joins the
    export. Test files are tunes written for the tests, never someone's song.
  - Typed charts: `[Verse]` names a section, `|: :|` repeats (`x3` for more than two), `1:` `2:` endings, `%` the bar
    before again, `N.C.` the band rests, `>4` a push (an 8th early), `<4>` a diamond (struck once, held), `(2- 5)` two in
    a bar; numbers, Roman numerals or chord letters. The Harmony Lab keeps its one-line charts.
  - "Comp this chart" passes by the mic when the chords are heard and the strums are on time; otherwise Matt grades it.

- **2026-12-29** Step 8.2 build notes (seven builders, four reviewers).
  - Chords on paper: a bar without a chord goes on with the one written before it, a later ending with the one before the
    first ending, the same on every pass (`chordAt`). Player, comping, chart, sheets and neck all use that rule. In a file,
    a bar whose notes don't fit the chord before is N.C.
  - Split bars change on the beat (three chords in 4/4 last 2+1+1 beats) in Songs, evenly in the Harmony Lab. Every chord
    change gets its root in the bass and a keys hit, in every page's band. Three beats are a waltz. A push swings with its
    style.
  - A song's tempo is shown in its meter's beat (a dotted quarter in 6/8) and stored in quarter notes.
  - Import: a file is recognized by its content, 20 MB at most. A key the app is at least 80% sure of replaces a key
    signature that disagrees, and "About this file" says so. A chord the app has no quality for plays as a simpler one;
    power chords stay out of the chart. D.S. and Coda jumps aren't followed. Files and typed charts share one reader of
    letter chords (`theory/chord-name.ts`).
  - The neck and the comping shapes take the song's own capo and tuning, for that song only.
  - Comping: a run passes with 90% of its chords heard and 80% of its strums within ±30 ms of the 16th grid. The mic can't
    tell whether a 7th or a 9th is there, so the plainer chord counts; it never passes a run in which it hears the count-in
    through a speaker. The tempo ladder starts at 60% of the song's tempo. Shapes stay within 8 frets of the nut or capo.
  - The sheet follows the playing order and stops following when he scrolls, until the music reaches what he looks at.
  - Drafts of charts live in their own store (`woodshed-drafts`), so a second tab can't wipe them. The export carries the
    Songs store under `workshop`.
  - The seven pieces are in `src/theory/pieces/`, written as tab over a chart (`trackFromTab`); their tests check bars,
    chord tones on strong beats, reach and jumps. Each ends on a chord that rings.

- **2026-12-29** PR 15 (step 8.2) merged at Matt's ask, before the guitar test ("merge it when finished and start 8.3").
- **2026-12-29** Step 8.3 plan: Ideas (`/ideas`), Transcribe (`/transcribe`) and Dictation (a tab of Ear).
  - An idea keeps what was heard; its beat, key and chords are worked out from it and can each be changed (`theory/sketch.ts`,
    `pulse.ts`, `harmonize.ts`). It plays and draws as a song (`sketchSong`), and "Make it a song" puts it in the Song
    Workshop. The app says when it isn't sure of the beat or the key, and offers a tap or a choice instead of a guess.
  - The desk opens a recording Matt owns; the file stays on the device (Dexie v7) and out of the export. A loop is a whole
    number of bars, which gives the tempo. He writes his notes first; "Check my ear" compares, and the app's own notes come
    second. Its note finder is for single lines, and says so over a full mix.
  - Dictation works on paper: ← hears it again, → shows the answer, then → got it or ← missed.

- **Waiting for Matt** (defaults in use until he says otherwise): 7#9's scale (minor pentatonic with the major 3rd);
  minor versions of the eight charts hidden in minor keys; the ink bars beside note names; Create's pop 4/4 groove
  under triplet licks; stage 2 solos that never use the lick; three licks with a single position in most keys, which
  pass "Three positions" on one try; ear progression keys (b6 = 8, 4- = 9); the vibrato targets. From 8.1: ±30 ms for
  a returning player (±40?); 2.2 wants all 3 choruses within ±120 ms; a rest over a change counts as a miss in 2.3;
  2.1 in A runs up to fret 17; no timing mark on reading and the study (1.5, 1.7, 2.7); the check tempos (2.2 and 2.6
  at 90, 2.3 and 2.5 at 80). From 8.2: comping at ±30 ms (with every chord right, a
  25 ms spread passes 30% of the runs, 20 ms 88%; ±40?); the seven pieces, by ear; Slow Kettle Blues at frets 12–15.
