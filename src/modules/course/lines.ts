// What a line unit plays: the drill's next line and the check's, in the key, from the day and how many lines came
// before. Pure: LineDrill plays, hears and grades them.
import type { LineMark, LineResult } from '../../practice/line'
import type { UnitId } from '../../practice/course'
import { pentatonicBoxes } from '../../theory/caged'
import type { NeckOptions } from '../../theory/fretboard'
import type { LickNote } from '../../theory/licks'
import { melody, READING, type ReadingLevel } from '../../theory/reading'
import { rhythmLine } from '../../theory/rhythms'
import { joinedBoxes, positionRun, runPositions, type RunShape } from '../../theory/runs'
import { MAJOR_KEYS, parallelMinor, type ScaleId } from '../../theory/scales'
import { STUDY, studyNotes } from '../../theory/studies'

/** Each unit's tempo: the check runs at it, and the drill's ladder climbs to it. */
export const LINE_BPM = { '1.3': 70, '1.4': 80, '1.5': 60, '1.7': 80, '2.1': 90, '2.7': 70 } as const
export type LineUnitId = keyof typeof LINE_BPM
export const isLineUnit = (unit: UnitId): unit is LineUnitId => unit in LINE_BPM

export interface Line {
  /** What it is, and where or how it is played. */
  title: string
  detail: string
  notes: LickNote[]
  perBeat: 3 | 4
  bars: number
  tonic: string
  scale: ScaleId
  /** `tab` with the neck; `melody` and `rhythm` are read at sight, a new one every time; `study` has staff and tab. */
  view: 'tab' | 'melody' | 'rhythm' | 'study'
  mark: LineMark
}

type Parts = Omit<Line, 'bars' | 'perBeat' | 'mark' | 'scale'> & Partial<Pick<Line, 'perBeat' | 'scale'>>

const MARK: Record<LineUnitId, LineMark> = {
  '1.3': { notes: 0.95, time: 0.8 },
  '1.4': { notes: 0.8, time: 0.8, rests: true },
  '1.5': { notes: 0.9 },
  '1.7': { notes: 0.9 },
  '2.1': { notes: 0.95, time: 0.8 },
  '2.7': { notes: 0.9 },
}

const line = (unit: LineUnitId, { perBeat = 4, scale = 'major', ...l }: Parts): Line => ({
  ...l,
  perBeat,
  scale,
  bars: Math.ceil(Math.max(...l.notes.map((n) => n.at + n.dur)) / (4 * perBeat)),
  mark: MARK[unit],
})

const turn = <T>(xs: readonly T[], k: number) => xs[k % xs.length]!
const pick = <T>(xs: readonly T[], random: () => number) => xs[Math.floor(random() * xs.length)]!
/** The frets a line covers, counted from the capo. */
const span = (notes: readonly LickNote[], { capo = 0 }: NeckOptions) => {
  const frets = notes.map((n) => n.fret - capo)
  return `frets ${Math.min(...frets)}–${Math.max(...frets)}`
}

const SHAPES: readonly [RunShape, string][] = [
  ['straight', ', up and down'],
  ['thirds', ' in 3rds'],
  ['threes', ' in threes'],
  ['fours', ' in fours'],
]
const RHYTHM_GRADES = ['Quarters and halves', '8ths', '16ths', 'Hits behind a rest']
/** Clean lines saved before a drill asks for more. */
const STEP_UP = 4
/** The rhythm line's grade, 1 to 4. */
export const rhythmGrade = (clean: number) => Math.min(RHYTHM_GRADES.length, 1 + Math.floor(clean / STEP_UP))

function scaleRun(tonic: string, position: number, shape: number, neck: NeckOptions) {
  const positions = runPositions(tonic, 'major', neck)
  const at = position % positions.length
  const [id, words] = turn(SHAPES, shape)
  const notes = positionRun(positions[at]!.notes, tonic, id)
  const detail = `Position ${at + 1} of ${positions.length}, ${span(notes, neck)}`
  return line('1.3', { title: `${tonic} major${words}`, detail, notes, tonic, view: 'tab' })
}

function joined(weekKey: string, neck: NeckOptions) {
  const tonic = parallelMinor(weekKey)
  const notes = joinedBoxes(tonic, neck)
  return line('2.1', {
    title: `${tonic} minor pentatonic, five boxes joined`,
    detail: `Up the neck and back, ${span(notes, neck)}`,
    notes,
    tonic,
    scale: 'minor-pentatonic',
    view: 'tab',
  })
}

function oneBox(weekKey: string, box: number, shape: 'threes' | 'fours', neck: NeckOptions) {
  const tonic = parallelMinor(weekKey)
  const place = pentatonicBoxes(tonic, 'minor', neck).find((b) => b.number === box)!
  const notes = positionRun(place.notes, tonic, shape)
  return line('2.1', {
    title: `${tonic} minor pentatonic in ${shape}`,
    detail: `Box ${box}, ${span(notes, neck)}`,
    notes,
    tonic,
    scale: 'minor-pentatonic',
    view: 'tab',
  })
}

const PLACE = { first: 'First position, frets 0–4', fifth: 'Fifth position, in shuffle 8ths' }
function reading(unit: '1.5' | '2.7', key: number, bars: number, random: () => number, easy: boolean) {
  const level: ReadingLevel = unit === '1.5' ? 'first' : 'fifth'
  const { keys, perBeat } = READING[level]
  const tonic = turn(keys, key)
  const title = `${bars === 4 ? 'Four' : 'Eight'} new bars in ${tonic} major`
  const notes = melody(level, tonic, bars, random, easy)
  return line(unit, { title, detail: PLACE[level], notes, perBeat, tonic, view: 'melody' })
}

const WHOLE = [0, 1, 2, 3]
function study(parts: number[]) {
  const [p] = parts
  const whole = parts.length > 1
  return line('1.7', {
    title: whole ? 'The whole study' : `Bars ${4 * p! + 1}–${4 * p! + 4}`,
    detail: whole ? `Sixteen bars in ${STUDY.tonic} major` : `${STUDY.tonic} major. ${STUDY.parts[p!]!.name}`,
    notes: studyNotes(parts),
    tonic: STUDY.tonic,
    view: 'study',
  })
}

export interface LineDay {
  /** The week's key: a major tonic. */
  tonic: string
  /** Days since the rotations began. */
  day: number
  /** Lines done before this one, this time round. */
  n: number
  /** The unit's clean lines saved so far: what the rhythm and reading lines ask for grows with them. */
  clean: number
  /** The neck's frets and capo, for the runs (the rest is written for the open neck). */
  neck?: NeckOptions
  random?: () => number
}

/** The drill's next line. */
export function drillLine(unit: LineUnitId, d: LineDay): Line {
  const { tonic, day, n, neck = {}, random = Math.random } = d
  switch (unit) {
    case '1.3':
      return scaleRun(tonic, day, n, neck)
    case '1.4': {
      const grade = rhythmGrade(d.clean)
      const detail = `Four new bars on muted strings, grade ${grade} of ${RHYTHM_GRADES.length}`
      const notes = rhythmLine(grade, 4, random)
      return line(unit, { title: RHYTHM_GRADES[grade - 1]!, detail, notes, tonic: 'C', view: 'rhythm' })
    }
    case '1.5':
    case '2.7':
      // The lesson's notes first, then the whole position.
      return reading(unit, day + n, 4, random, d.clean < STEP_UP)
    case '1.7':
      return study(turn([[0], [1], [2], [3], WHOLE], n))
    case '2.1': {
      const box = (Math.floor(day / 3) % 5) + 1
      return day % 3 === 0
        ? joined(tonic, neck)
        : oneBox(tonic, box, day % 3 === 1 ? 'threes' : 'fours', neck)
    }
  }
}

/** The check's line: new, or drawn at random, where the unit's check says so. */
export function checkLine(unit: LineUnitId, d: Pick<LineDay, 'tonic' | 'neck' | 'random'>): Line {
  const { tonic, neck = {}, random = Math.random } = d
  switch (unit) {
    case '1.3':
      return scaleRun(pick(MAJOR_KEYS, random), Math.floor(random() * 5), 0, neck)
    case '1.4':
      return line(unit, {
        title: 'Eight new bars',
        detail: 'On muted strings, quarters to 16ths',
        notes: rhythmLine(4, 8, random),
        tonic: 'C',
        view: 'rhythm',
      })
    case '1.5':
    case '2.7':
      return reading(unit, Math.floor(random() * 4), 8, random, true)
    case '1.7':
      return study(WHOLE)
    case '2.1':
      return joined(tonic, neck)
  }
}

/** What the mic heard of a run, in words: what was off, or all of it (`timed`: with how much was on time). */
export function resultWords(r: LineResult, what: 'notes' | 'hits', timed = false): string {
  const heard = `Heard ${r.right} of ${r.of} ${what}`
  switch (r.work) {
    case 'notes':
      return heard
    case 'time':
      return `${r.onTime} of ${r.of} ${what} on time`
    case 'rests':
      return `${heard}, and more in the rests`
    case 'calibrate':
      return `${heard}. Timing needs latency calibrated`
    default:
      return timed ? `${heard}, ${r.onTime} on time` : heard
  }
}
