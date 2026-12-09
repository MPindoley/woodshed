# Woodshed: Guitar App Build Spec for Claude Code

Dec 9, 2026 · Matt

## How to use this

Sections 2 through 12 are the build spec. Start a Claude Code session on this repo, turn on plan mode, and send the kickoff message below. Build one phase at a time. Play with each phase on your guitar for a day or two before starting the next, and bring back what felt off.

**Kickoff message**

```text
Read SPEC.md completely before writing any code. You are building Woodshed, a personal
guitar and music theory app for one player: me. Think hard about the architecture first.

1. Summarize what you understood in 10 bullets and list every place SPEC.md is ambiguous.
   Wait for my answers.
2. Create CLAUDE.md with the conventions, the color-by-interval system, and the guardrails
   from SPEC.md so they carry across sessions.
3. Propose the folder structure and the Phase 0 task list with acceptance criteria.
4. Build Phase 0. Write the theory engine tests first. Commit when they pass.

Stop at the end of every phase, give me a 5-minute checklist to test it with my guitar,
and wait for my feedback before starting the next phase.
```

**Message to resume a later session**

```text
Read CLAUDE.md and SPEC.md. We finished Phase [N]. When I played with it: [what felt off].
Fix those first, update CLAUDE.md with anything we decided, then plan Phase [N+1].
```

## Mission and player profile

Build the most thorough personal guitar teacher possible: an app that takes a player with solid time and a rusty fretboard to soloing with intent, comping with real groove, and playing what he hears in his head.

**Who you are building for**

- Matt, a returning player on electric and acoustic guitar.
- Knows chords, common chord shapes, and triads up and down the neck, but has not played in a while and needs a structured refresher.
- Played in a church band, so he plays in time and is comfortable locking in with other musicians.
- Visual learner. Every concept must be shown on a fretboard, color coded, and heard.
- Influences: Tomo Fujita and John Mayer. The goal is their method, not their songs: rhythm first, triads as the map, space and phrasing, blues vocabulary, singing what you play.
- In his words: "Methodical, artistic, slow but fast when needed. Solo and create music from my mind. Sing something in my head, then play it."

**What he wants to understand deeply**

- The makeup of every chord: formula, notes, voicings, and why it sounds the way it does.
- Scales across the whole neck, and which chords each one fits.
- Chord progressions through the number system (Nashville numbers and Roman numerals).
- How to solo methodically over changes instead of noodling in one box.

**Success targets** (the app measures these)

| Skill | Target |
| --- | --- |
| Fretboard notes | Name any note on any fret in under 2 seconds |
| Triads | Every major, minor, and diminished triad in all inversions on 4 string sets, at 80 bpm |
| Ear | Identify degrees 1 to 7 over a drone with 90% accuracy |
| Audiation | Sing a 4-note phrase and find it on the guitar within 3 tries |
| Soloing | Land a chord tone on beat 1 of every change over a blues and over 1 5 6- 4 |
| Numbers | Hear a 4-chord progression and write it in numbers |

## Teaching philosophy

The app teaches rhythm and feel first, uses triads as the map of the neck, makes the voice the source of melody, and puts new vocabulary to use the same day. Every feature must serve at least one rule below.

| Principle | What the app does |
| --- | --- |
| Rhythm is the foundation (Tomo Fujita) | Every session opens with groove: constant-motion 16th-note strumming, muted scratches, metronome on 2 and 4, gap-click time tests |
| Triads are the map | Scales, arpeggios, solos, and embellishments are always shown as triads plus added notes |
| Sing it first | Every melodic drill has a sing step, checked by the mic, before the play step |
| Less is more | Constraint drills force space, few notes, and dynamics; the solo review flags overplaying |
| Learn it, use it, change it | A new lick is learned slow, moved through positions and keys, used over a backing track, then varied, all in one session |
| Numbers over letters | Harmony and melody are labeled by degree relative to the key; letter names are a toggle |
| Slow is the default, speed is earned | A tempo ladder raises bpm only after clean reps; burst drills build speed for fast runs |
| Blues phrasing (John Mayer) | Bends to pitch, wide vibrato, call and response, major and minor pentatonic mixing |
| Rhythm and lead are one instrument | Chord embellishments with hammer-ons, pull-offs, and slides around a chord shape; double stops; fills between chord hits |
| Ears over eyes, eventually | Visual hints fade in levels: labels, then dots, then audio only |

Tomo Fujita was John Mayer's teacher at Berklee. The app borrows the core both are known for: groove, triads, listening, and restraint.

## Core modules and screens

Fourteen modules share one fretboard engine, one audio engine, and one color system. Build them in the order set in Build phases.

### 1. Today (home)

- Opens to today's session: the blocks, the minutes, and the one goal for the day.
- A big Start button; spacebar or foot pedal advances blocks.
- Skill map snapshot and this week's focus. A consistency calendar instead of a streak counter.

### 2. Fretboard Studio

- Full 22 or 24 fret neck with true fret spacing, inlays, and varied string thickness. Rosewood or maple look.
- Overlay any scale, chord, arpeggio, triad set, CAGED shape, or interval in any key.
- Label modes: note names, degrees (1, b3, 5), intervals, finger numbers, or none.
- Click a note to hear it; drag a path across notes and hear it played back.
- Position window: spotlight a 4 to 5 fret area or one CAGED shape and dim the rest.
- Overlap view: shows how pentatonic boxes, CAGED shapes, and triads sit on top of each other.
- Live mode: lights up the note you are playing, from the mic.
- Settings: left-handed, tunings (standard, half step down, drop D, DADGAD, open G), capo.

### 3. Chord Lab

- Build any chord from a root plus quality: triads, sus2, sus4, 6, 7, maj7, m7, m7b5, dim7, add9, 9, maj9, m9, 11, 13, 7#9, 7b9.
- Shows the formula (1 3 5 b7), the notes, and every playable voicing, filtered by string set, position, drop 2, drop 3, shell, open, or triad plus extension. Rejects stretches over 4 frets unless asked.
- A short plain-language note on each color tone: what the b7, 9, or 13 adds to the sound.
- Voice-leading view: choose two or more chords; animated lines show which notes move and by how much, and which stay put.
- Embellishment mode: pick a chord shape and see the scale notes within reach for hammer-ons, pull-offs, slides, and double stops. This is the Hendrix and Mayer rhythm-lead approach, taught with original examples.

### 4. Triad Trainer

- Major, minor, diminished, and augmented triads, all inversions, on string sets 1-2-3, 2-3-4, 3-4-5, 4-5-6.
- Drills: find a named triad and inversion on a string set; play a progression with the closest voicing; climb a key's diatonic triads up one string set.
- Mic checking: arpeggiated notes are checked one by one; strummed chords are checked with a chroma match.

### 5. Scale and Mode Explorer

- Minor and major pentatonic, blues, major, natural minor, the seven modes, harmonic minor, melodic minor.
- Each scale shows its formula, degrees, the five CAGED positions, an optional 3-notes-per-string view, the triads it contains, and the chords it fits (in numbers).
- Mode color view: same root, switch modes over a drone, with the changed degree highlighted.
- Blues extras: minor pentatonic with b5, major pentatonic with b3, and the major and minor mixing used in blues and Mayer-style playing.

### 6. Number System and Harmony Lab

- Diatonic chords for any key in Nashville numbers (1 2- 3- 4 5 6- 7°) and Roman numerals (I ii iii IV V vi vii°).
- Progression builder: type `1 5 6- 4`, pick a key, hear it, see it on the neck, transpose instantly. Capo helper included.
- Progression library: 1 5 6- 4, 1 4 6- 5, 4 1 5 6-, 12-bar and 8-bar blues, 2- 5 1, 1 6- 2- 5, 1 b7 4, 6- 4 1 5, neo-soul 4maj7 3-7 2-7 1maj7, borrowed chords (4-, b6, b7), and secondary dominants.
- Function colors for tonic, subdominant, and dominant, with tension and release arrows.
- Ear mode: hear a progression, enter the numbers. Starts with 1 4 5, then adds 6-, 2-, 3-, then borrowed chords.
- Chart reader for Nashville number charts: bars, split bars, pushes, diamonds (holds), and repeats.

### 7. Ear and Audiation Studio

The heart of "sing it, then play it."

- Drone degrees: a drone holds the key; the app plays a degree; you sing it back against a cents meter, then find it on the guitar.
- Intervals: hear, sing, play; ascending, descending, and harmonic.
- Sing-to-Fret: sing or hum a phrase; the app transcribes it, snaps it to the key, and shows it as degrees on the neck in the position you choose. Then you play it and the app compares.
- Call and response: the app plays a 1 to 2 bar original phrase over a groove; you answer by ear; it scores pitch and timing. Difficulty grows in length, range, rhythm, and chromatic notes.
- Hum then play: think a phrase, hum it, play it without looking. Tracks the hit rate over weeks.
- Transcription helper: load an audio file you own, loop a section, slow it without changing pitch, detect single notes to check your ear, and save the result as a lick.

### 8. Soloing Gym

- Backing tracks generated from numbers, key, tempo, and style: slow blues in 12/8, shuffle, funk, worship and pop in 4/4 and 6/8, ballad, neo-soul, and country with a Travis feel.
- Live target lane: the current chord's tones glow on the neck; the next chord's 3rd and 7th preview a beat early.
- Constraint drills, one per card:
  - Three notes only
  - One string only
  - Chord tones only, with the 3rd on beat 1 of each chord
  - Guide tones: a line of 3rds and 7ths through the changes
  - One note, rhythm only
  - Space: play 2 bars, rest 2 bars
  - Motif: state a 3 to 5 note idea, then repeat, transpose, displace, invert, and extend it
  - Enclosures: approach targets from above and below
  - Bends to pitch: bend to a chord tone while the meter shows whether you hit it
  - Dynamics: a soft to loud arc over 8 bars
- Live readout: share of chord tones on strong beats, note density, range used, and timing against the grid.
- Solo review: a piano roll of your solo over the chord changes, notes colored by role (chord tone, scale tone, outside), with playback and a "best moment" marker.

### 9. Rhythm and Groove Lab

- Constant-motion trainer: a 16th-note grid where you choose which strokes hit and which are muted; an animated pick-hand arrow shows down and up.
- Muting drills: left-hand scratch, palm mute, ghost notes.
- Metronome: click on 2 and 4, subdivisions, swing amount, tempo ramp, odd meters, and a gap click that drops out for a set number of bars.
- Timing analysis: onset detection from the mic shows a rush and drag histogram in milliseconds.
- Comping patterns: funk and R&B triads on the top strings, double stops, and single-note funk lines, all original.

### 10. Vocabulary Builder

- Original licks in styles: blues, Mayer-influenced, Tomo-influenced funk, country, neo-soul.
- Each lick shows tab, notation, degrees, an animated fretboard, and audio at 50, 75, and 100% speed.
- Tags: scale, degrees, technique, the chord it fits, difficulty.
- Five-step mastery: learn it slow, play it in 3 positions, move it to 3 keys, use it in a solo, make a variation. The app tracks each step.
- Add your own licks by typing tab or by recording and transcribing.
- Lick mutator: generates variations by rhythmic displacement, inversion, truncation, and moving the lick to another chord.

### 11. Technique Lab

- Bend accuracy for half, whole, and step-and-a-half bends with a pitch meter.
- Vibrato analysis: rate and width plotted against a target (wide and slow for blues, or narrow and fast).
- Hammer-ons, pull-offs, slides, double stops, rakes, hybrid picking.
- Acoustic: Travis picking with an alternating thumb bass, thumb percussion basics, fingerstyle arpeggios.
- Electric and acoustic days: the session builder swaps technique content by the guitar you pick.

### 12. Song Workshop

- Import Guitar Pro or MusicXML files you own; tab and notation render and play.
- Or build a chart by typing chords or numbers.
- Analysis: key detection, chords converted to numbers, the scale positions that fit each section, and borrowed chords flagged.
- Loop, slow down, count in. No bundled songs.

### 13. Composition Pad

- One-tap idea capture (voice or guitar), tagged with detected key and tempo.
- Sing-to-sketch: hum a melody, see it as degrees, get chord suggestions in numbers, and turn it into a backing loop.
- Progression sketcher with a melody lane.
- Daily prompt: write one 4-bar phrase.

### 14. Journal, Progress, and Coach

- Every session logs its blocks, tempos, accuracy, a one-line reflection, and recordings.
- Weekly review: what improved, what is stuck, and next week's focus.
- Optional AI coach through the Claude API: explains concepts in plain words, writes new constraint drills, and reads the journal to suggest the next focus. Core features never depend on it.
- Built-in chromatic tuner, plus tone notes for styles (clean neck-pickup blues, compressed funk clean, edge of breakup) as text guidance.

## Curriculum and daily practice engine

Progress is gated by mastery, not dates. Week ranges are a guide for 40 minutes a day, 5 days a week.

**Player path**

1. **Re-entry assessment (week 1).** Note naming speed, triads by string set, pentatonic positions, a degree ear test, gap-click timing, and sing-match. Output: a skill map and a starting placement in each module.
2. **Re-map the neck (weeks 1 to 3).** All notes, triads in every inversion on 4 string sets, CAGED links, and the major scale built from triads. Rhythm: constant-motion 16ths with muted scratches. Capstone: G C D voice-led on every string set at 80 bpm.
3. **Pentatonic and blues language (weeks 3 to 6).** Five positions tied to CAGED, major and minor mixing, bends to pitch, vibrato, 10 core licks in 3 keys, call and response. Ear: 1, b3, 4, 5, b7. Capstone: 3 recorded choruses of slow blues in A.
4. **Numbers and chord tones (weeks 6 to 10).** Diatonic harmony in numbers, 1 5 6- 4, 2- 5 1, guide tones, arpeggios inside the pentatonic boxes. Capstone: hear a progression, write it in numbers, and land chord tones on it.
5. **Rhythm-lead hybrid (weeks 10 to 14).** Chord embellishment, double stops, triad comping, funk rhythm, and Travis picking on acoustic. Capstone: comp and fill through a 12/8 ballad without dropping the groove.
6. **Color and extended harmony (weeks 14 to 20).** Modes as colors, 7th and 9th chords, neo-soul voicings, borrowed chords, secondary dominants. Capstone: an original 16-bar solo over a progression with a borrowed chord.
7. **Your own voice (ongoing).** Transcribe songs you choose, compose daily phrases, write a full song sketch. Capstone: a recorded original piece, melody first, harmony from the numbers.

Audiation runs every day from week 1: sing it first, drone degrees, intervals, call and response, sing-to-fret, hum then play. A stage opens only when the previous capstone passes; the ear and voice work beside it never stops.

**Daily session (40 minutes)**

| Block | Minutes | What happens |
| --- | --- | --- |
| Groove warm-up | 5 | Constant-motion 16ths, muting, gap click |
| Fretboard map | 7 | Today's triad or scale target plus spaced-repetition flash drills |
| Ear and voice | 7 | Drone degrees, intervals, sing then play |
| Vocabulary | 6 | One lick, slow, through 3 positions or keys |
| Application | 10 | A constraint solo over a backing track using today's material |
| Create | 3 | Record one original phrase |
| Reflect | 2 | One-line journal and a 1 to 5 session rating |

**Session engine rules**

- Lengths of 20, 40, or 60 minutes scale the blocks; 20-minute days keep groove, ear, and application.
- Spaced repetition (FSRS) schedules review cards: fret notes, chord formulas, degrees by ear, progressions, and licks.
- Interleaving: topics rotate so no block repeats the same drill two days in a row unless it is failing.
- Adaptive difficulty: under 80% accuracy repeats the drill 8 bpm slower; over 95% for 3 sessions raises the tempo or difficulty.
- Tempo ladder: start at 60% of the target tempo, add 4 bpm after 3 clean reps, drop 8 bpm after 2 misses.
- Burst mode for speed: short groups at target tempo with holds between, then link the groups.
- Hint fade: each drill steps from full labels, to dots only, to no visuals, as accuracy holds.
- Guitar choice at session start (electric or acoustic) swaps the technique content.
- One free-play day a week: a backing track, a recorder, and no scoring.

## Visual design system

One color always means one interval, everywhere in the app, so the eye learns harmony before the brain names it.

**Look and feel**

- Dark, warm "studio at night" theme: deep charcoal background, warm wood fretboard, cream text, one amber accent. A light theme for daytime.
- Feels like a premium instrument tool, not a cartoon game. Progress is shown honestly and calmly.
- Big, glanceable controls, readable from 6 feet away with a guitar in hand.

**Color by interval**

| Degree | Color | Marker shape |
| --- | --- | --- |
| Root (1) | Red | Square |
| 3rd (3 or b3) | Amber | Circle |
| 5th (5) | Blue | Circle |
| 7th (7 or b7) | Purple | Circle |
| 9th (2 or 9) | Teal | Diamond |
| 11th (4 or 11) | Green | Diamond |
| 13th (6 or 13) | Pink | Diamond |
| Altered and blue notes (b5, #5, b9, #9) | White outline | Ring |

- Shape and label always back up color, so nothing depends on color alone.
- Chord function (tonic, subdominant, dominant) uses a separate muted palette on progression timelines so it never clashes with interval colors.

**Fretboard**

- Logarithmic fret spacing, inlay dots, thicker bass strings, and a pulse on the note being played.
- Hint-fade levels: full labels, dots only, ghosted dots, hidden.
- Optional heat map of where you actually play during solos, to show when you are stuck in one box.

**Layout and motion**

- Laptop and iPad landscape: the fretboard runs full width along the bottom; the lesson, notation, or backing-track controls sit above it.
- Phone: companion mode for the tuner, metronome, flashcards, and journal.
- Hands-free: spacebar, arrow keys, and a Bluetooth page-turner foot pedal (it sends key presses) start, stop, advance, and change tempo.
- Motion only where it explains something: voice-leading lines, the pick-hand arrow, the playhead. Respect reduced-motion settings.
- Tab and degrees by default; standard notation as a toggle. Tabular numerals for numbers and degrees.

## Tech stack and audio architecture

Build a local-first web app (PWA) in React and TypeScript, with all audio analysis off the main thread. Target: visual feedback within 50 ms of a played note.

| Layer | Choice | Notes |
| --- | --- | --- |
| App | React, TypeScript (strict), Vite, Tailwind, Zustand, React Router | Installable PWA; deploy to Vercel |
| Storage | IndexedDB via Dexie | No account; JSON export and import for backup |
| Theory engine | `tonal` plus custom modules in `src/theory` | Fretboard mapping, voicings, voice leading, CAGED, number parsing; fully unit tested with Vitest |
| Audio out | Tone.js transport and scheduling | Metronome, drones, backing tracks; sampled guitar, bass, keys, and drums from license-checked free sample sets (evaluate `smplr` and `tonejs-instruments`) |
| Audio in | `getUserMedia` plus AudioWorklet | Echo cancellation, noise suppression, and auto gain turned off |
| Pitch detection | McLeod pitch method (`pitchy`) or YIN | Window large enough for low E at 82 Hz (2048 samples at 48 kHz or more) |
| Note segmentation | Onset detection (spectral flux) plus pitch stability | Feeds sing-to-fret, call and response, and timing analysis |
| Chord check | Chromagram matched to expected pitch classes | Polyphonic pitch detection is unreliable, so strummed chord checks are a soft score |
| Slow-down | SoundTouch-based time stretch | Loops and slows audio you own without changing pitch |
| Notation and tab | alphaTab for files and full tab; VexFlow for small snippets | Guitar Pro and MusicXML import |
| Recording | MediaRecorder; waveforms with wavesurfer.js | Stored in IndexedDB |
| Spaced repetition | `ts-fsrs` | Review card scheduling |
| Optional | Web MIDI input; Claude API coach through a Vercel function | The API key lives in a server environment variable, never in the client bundle |

**Audio rules**

- Schedule every sound on the AudioContext clock, never with `setTimeout`.
- Latency calibration wizard: play along with clicks, measure the offset, and apply it to every timing score.
- Inputs: built-in mic for acoustic; USB audio interface or a mic on the amp for electric. Show an input level meter and a clipping warning.
- Rendering: SVG for the fretboard and diagrams; Canvas for live meters and the piano roll.
- Browsers: Chrome on desktop first. Test Safari on iPad for the mic and AudioWorklet before calling any audio phase done.

**Suggested folder structure**

```text
src/
  theory/      notes, intervals, scales, chords, voicings, numbers, caged (pure TS, tested)
  audio/       engine, metronome, instruments, backing, input, pitch, onset, chroma
  fretboard/   Fretboard component, overlays, label modes, heat map
  modules/     today, studio, chord-lab, triads, scales, numbers, ear, solo-gym,
               rhythm, vocab, technique, songs, compose, journal
  practice/    session builder, curriculum, assessment, fsrs, adaptive rules
  data/        dexie schema, repositories, backup
  ui/          design tokens, color-by-interval, shared components
```

## Data model and progress tracking

Everything is stored on the device, and every score traces back to the attempts behind it.

| Entity | Key fields | Used for |
| --- | --- | --- |
| Profile | handedness, tuning, guitars, amp, session length, current stage | Session builder and settings |
| Skill | id, area, mastery 0 to 100, best tempo, target tempo, last practiced | Skill map and adaptive difficulty |
| ReviewCard | FSRS state, prompt type (fret note, chord formula, degree by ear, progression, lick) | Spaced repetition |
| Attempt | exercise, time, pitch error in cents, timing error in ms, result | Every score and chart |
| Session | date, blocks, minutes, guitar used, reflection, rating, recordings | Journal and weekly review |
| Lick | tab, degrees, key, tags, mastery steps done | Vocabulary Builder |
| Progression | numbers, key, style, tempo | Harmony Lab and backing tracks |
| Recording | audio blob, key, tempo, tags, linked session | Playback and solo review |
| Idea | audio or degrees, detected key and tempo, notes | Composition Pad |

**Progress views**

- Skill map: mastery by area, plus a fretboard heat map of known and unknown positions.
- Tempo history for each drill.
- Ear accuracy by degree and by interval.
- Timing histogram (rush and drag) by week.
- Consistency calendar and minutes by area, with no punishing streaks.
- Before and after: replay your first and latest recording of the same drill side by side.

## Build phases

Ten phases, each leaving the app usable for real practice, ending with passing tests and a 5-minute guitar-in-hand test checklist for Matt.

| Phase | Scope | Done when |
| --- | --- | --- |
| 0. Foundation | Vite, React, TypeScript, Tailwind, Vitest, ESLint, Prettier; the theory engine | 150+ theory tests pass; C major 2nd inversion on strings 2-3-4 returns the right frets; `1 5 6- 4` in G returns G D Em C; F major spells Bb, not A# |
| 1. Visual core | Fretboard Studio, Chord Lab, Triad Trainer with audio playback | Any scale, chord, or triad shows in any key with every label mode and the interval colors; click-to-hear and voicing filters work |
| 2. Audio core | Tuner, metronome (2 and 4, gap click, ramp), mic input, pitch detection, latency calibration | Tuner within 3 cents of a reference; single notes detected from open low E to the 22nd fret on high E; no metronome drift over 10 minutes |
| 3. Harmony | Number System Lab, progression library, backing track generator | Type numbers, choose key, style, and tempo, and get a drums, bass, and keys loop that transposes live in 8 styles |
| 4. Ear | Drone degrees, intervals, sing-to-fret, call and response | A sung 4-note phrase shows on the neck as degrees within 1 second; call and response scores pitch and timing |
| 5. Soloing | Soloing Gym: target lane, constraint drills, live readout, solo review | Chord tones light up in time with the changes; the piano-roll review colors notes by role |
| 6. Practice engine | Today screen, assessment, curriculum, session builder, FSRS, journal, progress views | A full 40-minute session runs hands-free with the pedal and saves every attempt |
| 7. Depth | Rhythm Lab timing analysis, Vocabulary Builder, lick mutator, Technique Lab | Bend and vibrato meters work on electric and acoustic; 30 original licks with tags |
| 8. Music | Song Workshop import, transcription helper, Composition Pad | A Guitar Pro file plays with loop and slow-down; a hummed melody becomes a progression sketch |
| 9. Polish | PWA install, iPad layout, phone companion, backup, optional AI coach | Works offline; export and import round-trip all data |

## Guardrails for Claude Code

These rules hold in every phase and go into CLAUDE.md on day one.

- **Copyright:** bundle no song tabs, lyrics, recordings, or album art. Every lick, phrase, and backing part is original. Artist names appear only as style descriptions in lesson text, never as branding, images, or likeness. Imports are limited to files the user owns.
- **Theory correctness:** every theory function has unit tests. Spell notes correctly for the key (F# in D major, Bb in F major). Check chord spellings against a known reference table in the tests.
- **Audio timing:** schedule on the AudioContext clock; run analysis in AudioWorklets or Web Workers; never block the main thread during playback.
- **Accessibility:** never rely on color alone; every label toggles; full keyboard and pedal control; reduced motion respected.
- **Local-first:** works offline after the first load; no account; data stays on the device unless exported.
- **Code quality:** TypeScript strict, small focused components, no single giant component file, ESLint and Prettier clean, tests passing at every commit.
- **Process:** small commits per feature; update CLAUDE.md whenever a decision is made; ask before adding a heavy dependency; ask Matt when a teaching choice is unclear instead of guessing.
- **Tone of the app:** encouraging and plain. Honest progress, no guilt mechanics, no confetti spam.

## More ideas to refine later

Not in the phase plan yet; pick the ones worth adding after Phase 6.

- **Fog-of-war fretboard:** positions you have not mastered stay dim and light up as you learn them.
- **Trading fours:** the app plays 4 bars of an original phrase, and you answer with 4.
- **Reactive band:** play softer and the drums drop to a rim click; dig in and they open up.
- **Auto practice timer:** counts only the minutes it actually hears you playing.
- **Looper:** record a rhythm part with the pedal, then solo over yourself.
- **Set list builder:** songs as number charts with keys, capo positions, and a quick key change for a vocalist.
- **Song DNA:** type any song's chords and see the numbers, the borrowed chords, and which curriculum stage covers each idea.
- **Webcam check:** record your hands and compare fretting and picking posture with past clips.
- **Listening assignments:** each stage suggests what to listen for and in which styles, as text only.
- **MIDI guitar support:** a MIDI pickup gives exact polyphonic checking for chords.
- **Export:** licks and solos to Guitar Pro or MusicXML.
- **Vibrato over time:** compare this month's bends and vibrato to your first week.
- **Teach-back mode:** explain a concept out loud into the app and play it back to hear whether you really know it.

## Open decisions

These defaults hold until Matt says otherwise.

| Decision | Default |
| --- | --- |
| Main practice screen | Laptop in Chrome, iPad as a second screen |
| Electric input | Support both a USB audio interface and a mic on the amp |
| Daily time | 40 minutes, 5 days a week |
| Handedness and tuning | Right-handed, standard tuning |
| Harmony labels | Nashville numbers first, Roman numerals as a toggle |
| Notation | Tab plus degrees; standard notation as a toggle |
| AI coach | Off until Phase 9 |
| App name | Woodshed (alternatives: Shed, Pocket, Inner Ear) |
