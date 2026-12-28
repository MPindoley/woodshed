// The course (CLAUDE.md, Phase 8): each level's units in order, and what today's session takes from them. Everything
// a unit remembers is a saved attempt: `lesson-<id>` (its closing question), `check-<id>`, and `unit-<id>` for a drill
// of its own.
import type { Attempt } from '../data/db'
import { addDays, dayNumber, localDate } from './calendar'
import type { LevelId } from './curriculum'

export type UnitId =
  | '1.1'
  | '1.2'
  | '1.3'
  | '1.4'
  | '1.5'
  | '1.6'
  | '1.7'
  | '2.1'
  | '2.2'
  | '2.3'
  | '2.4'
  | '2.5'
  | '2.6'
  | '2.7'

/** Two units run side by side: one for the hands and the neck, one for ear, time and reading. */
export type Strand = 'neck' | 'ear'

export interface Unit {
  id: UnitId
  title: string
  strand: Strand
  /** Units of the same level that must be passed (or set aside) first. */
  needs: readonly UnitId[]
  /** What passing it means, after "You can". */
  can: string
  /** The Today block its drill takes: the unit's own, or the daily one it stands in for. */
  block: 'unit' | 'groove' | 'ear' | 'read'
  /** The daily drill in words. */
  drill: string
  /** The check: what to play, and what the pass mark is. */
  check: { task: string; mark: string }
}

const unit = (
  id: UnitId,
  title: string,
  strand: Strand,
  block: Unit['block'],
  needs: UnitId[],
  words: Pick<Unit, 'can' | 'drill' | 'check'>,
): Unit => ({ id, title, strand, block, needs, ...words })

export const UNITS: readonly Unit[] = [
  unit('1.1', 'Every note', 'neck', 'unit', [], {
    can: 'find any note on any string in under 3 seconds',
    drill: 'Find each note as fast as you can, sharps and flats included.',
    check: {
      task: 'Find 20 notes, half of them sharps or flats.',
      mark: '18 of 20 right, half of them in under 3 s',
    },
  }),
  unit('1.2', 'Triads', 'neck', 'unit', ['1.1'], {
    can: 'play any triad of a key, in any inversion, in time',
    drill: 'Climb the key’s seven triads, a new string set every day.',
    check: {
      task: 'Play the key’s seven chords, one a bar at 60 bpm, on strings and in inversions drawn for you.',
      mark: 'all 7 heard',
    },
  }),
  unit('1.3', 'The major scale and its keys', 'neck', 'unit', ['1.2'], {
    can: 'run two octaves of any major scale, in any position, in time',
    drill: 'Run the scale up and down in 8ths. Clean runs climb the tempo.',
    check: {
      task: 'Two octaves up and down in 8ths at 70 bpm, in a key and position drawn for you.',
      mark: '95% of the notes right, 80% on time',
    },
  }),
  unit('1.4', 'Time', 'ear', 'groove', [], {
    can: 'read a rhythm and strum it with a click',
    drill: 'Strum one-bar rhythms on muted strings, a new line every time.',
    check: { task: 'Strum 8 new bars at 80 bpm.', mark: '80% of the hits on time, and the rests kept clear' },
  }),
  unit('1.5', 'Reading in first position', 'ear', 'read', ['1.1', '1.4'], {
    can: 'read an easy melody in C, G, F or D',
    drill: 'Read four new bars in first position.',
    check: { task: 'Read 8 new bars at 60 bpm.', mark: '90% of the notes right' },
  }),
  unit('1.6', 'Ear: degrees, triads and 1 4 5', 'ear', 'ear', ['1.4'], {
    can: 'name a degree over a drone, a triad’s quality, and 1 4 5 progressions',
    drill: 'Degrees, triad qualities and 1 4 5 progressions take turns.',
    check: {
      task: 'Name 20 degrees, 10 triads and three 1 4 5 progressions.',
      mark: '18 of 20, 9 of 10 and all three',
    },
  }),
  unit('1.7', 'A first study', 'neck', 'unit', ['1.3', '1.5'], {
    can: 'play a 16-bar piece from the page, in time',
    drill: 'Learn the study four bars at a time.',
    check: { task: 'Play the whole study at 80 bpm, recorded.', mark: '90% of the notes right' },
  }),
  unit('2.1', 'Five boxes, joined', 'neck', 'unit', [], {
    can: 'run the minor pentatonic from box 1 to box 5 and back without a stop',
    drill: 'Run through the boxes in 8ths: straight, in threes, in fours.',
    check: {
      task: 'Boxes 1 to 5 and back in 8ths at 90 bpm, in the week’s key.',
      mark: '95% of the notes right, 80% on time',
    },
  }),
  unit('2.2', 'The 12-bar form', 'ear', 'groove', [], {
    can: 'keep your place in a 12-bar blues when the band stops',
    drill: 'Play the blues while the band drops out for bars 5 to 8.',
    check: {
      task: 'Three choruses with the band silent in bars 5 to 8.',
      mark: 'back on beat 1 of bar 9 every chorus, on the 5 chord. The mic hears the beat; you say if it was the 5',
    },
  }),
  unit('2.3', 'Minor and major together', 'neck', 'unit', ['2.1', '2.2'], {
    can: 'mix the ♭3 and the 3 on purpose',
    drill: 'Two choruses: the 3 over the 1 chord, the ♭3 over the 4 chord.',
    check: {
      task: 'Solo for two choruses of blues.',
      mark: '80% of the changes landed, and the key’s 3 never held over the 4 chord',
    },
  }),
  unit('2.4', 'Hands that sing', 'neck', 'unit', ['2.1'], {
    can: 'bend in tune and shake a note on purpose',
    drill: 'Bends and vibrato on the meter, a day each.',
    check: {
      task: '10 bends and 5 vibratos on the meter.',
      mark: '10 bends within ±20¢ in at most 12 tries, 5 vibratos in the target in at most 6',
    },
  }),
  unit('2.5', 'Phrases', 'neck', 'unit', ['2.3', '2.4'], {
    can: 'build a chorus from one idea: say it, say it again, answer it',
    drill: 'One idea over 12 bars: say it, repeat it, answer it.',
    check: {
      task: 'One chorus: an idea in bars 1–2, again in 5–6, an answer in 9–10.',
      mark: 'the idea comes back, and the bars in between are silent',
    },
  }),
  unit('2.6', 'Blues rhythm guitar', 'ear', 'groove', ['2.2'], {
    can: 'comp a 12-bar blues with three-note chords',
    drill: 'Comp the 12 bars with shell chords, one strum a bar.',
    check: { task: 'Comp one 12-bar chorus at 90 bpm.', mark: 'every chord heard' },
  }),
  unit('2.7', 'Reading in fifth position', 'ear', 'read', ['2.2'], {
    can: 'read shuffle 8ths in fifth position',
    drill: 'Read four new bars of shuffle in fifth position.',
    check: { task: 'Read 8 new bars of shuffle at 70 bpm.', mark: '90% of the notes right' },
  }),
]

export const LEVEL_UNITS = (level: LevelId) => UNITS.filter((u) => u.id.startsWith(`${level}.`))
export const unitOf = (id: UnitId) => UNITS.find((u) => u.id === id)!
export const lessonExercise = (id: UnitId) => `lesson-${id}`
export const checkExercise = (id: UnitId) => `check-${id}`
/** A unit's own daily drill, where no other drill's exercise fits (a scale run, a rhythm line, a study). */
export const unitExercise = (id: UnitId) => `unit-${id}`

/** What a unit's daily drill saves as, where it is a drill the app had before the course. */
const DRILLS: Partial<Record<UnitId, RegExp>> = {
  '1.1': /^notes-find$/,
  '1.2': /^triads-climb$/,
  '1.6': /^ear-(degree|quality|progression)/,
  '2.3': /^solo-mix$/,
  '2.4': /^tech-(bend|vibrato)$/,
  '2.5': /^solo-aab$/,
}
const isDrill = (id: UnitId, exercise: string) => DRILLS[id]?.test(exercise) ?? exercise === unitExercise(id)

/**
 * A check comes up once its drill has been played on this many days, or a week after the unit got under way (some
 * drills save nothing with the mic off), and again this many days after a try that didn't pass, so the other unit's
 * check has its turn and the drill its days. A unit open for `STUCK` days may be set aside.
 */
const DRILL_DAYS = 3
const CHECK_BY = 7
const RETRY_AFTER = 2
const STUCK = 21

export interface UnitState {
  unit: Unit
  /** `later`: set aside for now; the units that need it are open. */
  status: 'passed' | 'open' | 'locked' | 'later'
  /** The local day its lesson was first finished. */
  learned?: string
  /** The local day it got under way: its lesson's, or the day the units it needs were passed when that came later. */
  since?: string
  /** Its check tries, oldest first (`unsure`: one that ended without a grade). */
  tries: Attempt[]
}

/** Where each of the level's units stands. */
export function unitStates(level: LevelId, attempts: Attempt[], later: readonly UnitId[]): UnitState[] {
  const states = new Map<UnitId, UnitState>()
  for (const unit of LEVEL_UNITS(level)) {
    const of = (exercise: string) =>
      attempts.filter((a) => a.exercise === exercise).sort((a, b) => a.time - b.time)
    const tries = of(checkExercise(unit.id))
    // An unsure one is a lesson skipped.
    const first = of(lessonExercise(unit.id)).find((a) => a.result !== 'unsure')
    const learned = first && localDate(first.time)
    const opened = unit.needs.flatMap((n) => states.get(n)!.tries.find((t) => t.result === 'pass') ?? [])
    const open = unit.needs.every((n) => ['passed', 'later'].includes(states.get(n)!.status))
    states.set(unit.id, {
      unit,
      status: tries.some((t) => t.result === 'pass')
        ? 'passed'
        : later.includes(unit.id)
          ? 'later'
          : open
            ? 'open'
            : 'locked',
      learned,
      since: learned && [learned, ...opened.map((t) => localDate(t.time))].sort().at(-1),
      tries,
    })
  }
  return [...states.values()]
}

export interface CourseDay {
  /** The units under way: at most one for the neck, then one for the ear. */
  units: UnitState[]
  /** A new lesson, or one question about a lesson learned; none on a check day. */
  lesson?: { unit: UnitId; kind: 'new' | 'recall' }
  /** The unit whose check is up today (a new lesson goes first, and the check waits a day, unless it was just skipped). */
  check?: UnitId
  /** Under way for three weeks: offer to set it aside. */
  stuck?: UnitId
  /** Every unit of the level is passed. */
  done: boolean
  /** Nothing left but units set aside: the level's capstone may come up. */
  ready: boolean
}

/** What the course puts in a day's session at a level. The two units' questions take turns by `turn`. */
export function courseDay(
  level: LevelId,
  date: string,
  attempts: Attempt[],
  later: readonly UnitId[],
  turn = dayNumber(date),
): CourseDay {
  const states = unitStates(level, attempts, later)
  const left = (s: UnitState) => s.status === 'open' || s.status === 'later'
  const units = (['neck', 'ear'] as const).flatMap((strand) => {
    const mine = states.filter((s) => s.unit.strand === strand && left(s))
    // A set-aside unit comes back once nothing else of the level is open or still to open.
    const next =
      // One whose lesson is learned keeps its place when an earlier one opens.
      mine.find((s) => s.status === 'open' && s.learned) ??
      mine.find((s) => s.status === 'open') ??
      (states.some((s) => s.status === 'open' || s.status === 'locked') ? undefined : mine[0])
    return next ? [next] : []
  })
  const last = (s: UnitState) => s.tries.at(-1)?.time ?? 0
  const drilled = (s: UnitState) => {
    const days = attempts.filter((a) => isDrill(s.unit.id, a.exercise)).map((a) => localDate(a.time))
    return new Set(days.filter((d) => d >= s.since! && d < date)).size
  }
  const due = units
    .filter(
      (s) =>
        s.learned &&
        (drilled(s) >= DRILL_DAYS || date >= addDays(s.since!, CHECK_BY)) &&
        (!s.tries.length || date >= addDays(localDate(last(s)), RETRY_AFTER)),
    )
    .sort((a, b) => last(a) - last(b))
  const taught = states.some((s) => s.learned === date)
  const untaught = taught ? undefined : units.find((s) => !s.learned)
  // A lesson skipped since the last check lets a check that is up go first.
  const skipped = attempts.some(
    (a) =>
      untaught && a.exercise === lessonExercise(untaught.unit.id) && states.every((s) => last(s) < a.time),
  )
  const fresh = skipped && due.length ? undefined : untaught
  const learned = units.filter((s) => s.learned)
  const recall = learned[turn % Math.max(1, learned.length)]
  const check = fresh ? undefined : due[0]
  const lesson = fresh
    ? { unit: fresh.unit.id, kind: 'new' as const }
    : check
      ? undefined
      : recall && { unit: recall.unit.id, kind: 'recall' as const }
  const stuck = units.find((s) => s.status === 'open' && s.learned && date >= addDays(s.since!, STUCK))
  return {
    units,
    ...(lesson && { lesson }),
    ...(check && { check: check.unit.id }),
    ...(stuck && { stuck: stuck.unit.id }),
    done: states.length > 0 && states.every((s) => s.status === 'passed'),
    ready: states.every((s) => s.status === 'passed' || s.status === 'later'),
  }
}
