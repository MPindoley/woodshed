import { describe, expect, it } from 'vitest'
import { unitOf } from '../../practice/course'
import { seeded } from '../../theory/phrases'
import { MAJOR_KEYS } from '../../theory/scales'
import { checkLine, drillLine, isLineUnit, LINE_BPM, resultWords, rhythmGrade, type Line } from './lines'

const day = { tonic: 'C', day: 0, n: 0, clean: 0 }
const names = (l: Line, k = 8) =>
  l.notes
    .slice(0, k)
    .map((n) => n.note)
    .join(' ')

describe('the scale run (1.3)', () => {
  it('takes the shapes by turns in the day’s position', () => {
    const run = (n: number, d = 0) => drillLine('1.3', { ...day, day: d, n })
    expect([0, 1, 2, 3, 4].map((n) => names(run(n), 6))).toEqual([
      'C D E F G A',
      'C E D F E G',
      'C D E D E F',
      'C D E F D E',
      'C D E F G A',
    ])
    expect(run(1).title).toBe('C major in 3rds')
    // C major's lowest position is the open one.
    expect(run(0).detail).toBe('Position 1 of 5, frets 0–3')
    const lows = [0, 1, 2, 3, 4].map((d) => Math.min(...run(0, d).notes.map((n) => n.fret)))
    expect(lows).toEqual([...lows].sort((a, b) => a - b))
    expect(run(0, 5).notes).toEqual(run(0, 0).notes)
  })
  it('counts the frets from the capo', () => {
    const l = drillLine('1.3', { ...day, neck: { capo: 3 } })
    expect(Math.min(...l.notes.map((n) => n.fret))).toBeGreaterThanOrEqual(3)
    expect(l.detail).toContain(`frets ${Math.min(...l.notes.map((n) => n.fret)) - 3}–`)
  })
  it('checks two octaves straight, in a key and position drawn at random', () => {
    const lines = Array.from({ length: 40 }, (_, s) => checkLine('1.3', { tonic: 'C', random: seeded(s) }))
    expect(new Set(lines.map((l) => l.tonic)).size).toBeGreaterThan(8)
    expect(new Set(lines.map((l) => l.detail)).size).toBeGreaterThan(8)
    for (const l of lines) {
      expect(l.mark).toEqual({ notes: 0.95, time: 0.8 })
      const midis = l.notes.map((n) => n.midi)
      expect(Math.max(...midis) - Math.min(...midis)).toBeGreaterThanOrEqual(24)
    }
  })
})

describe('the rhythm line (1.4)', () => {
  it('goes up a grade every 4 clean lines, to the 4th', () => {
    expect([0, 3, 4, 8, 11, 12, 99].map(rhythmGrade)).toEqual([1, 1, 2, 3, 3, 4, 4])
  })
  it('is four new bars of the grade, and eight of every grade in the check', () => {
    const l = drillLine('1.4', { ...day, clean: 5, random: seeded(1) })
    expect(l).toMatchObject({ bars: 4, view: 'rhythm', title: '8ths' })
    expect(l.notes.every((n) => n.at % 2 === 0)).toBe(true)
    expect(checkLine('1.4', { tonic: 'C', random: seeded(1) })).toMatchObject({
      bars: 8,
      mark: { notes: 0.8, time: 0.8, rests: true },
    })
  })
})

describe('the reading lines (1.5, 2.7)', () => {
  it('take the level’s keys by turns, four bars at a time', () => {
    const keys = (unit: '1.5' | '2.7') =>
      [0, 1, 2, 3, 4].map((n) => drillLine(unit, { ...day, n, random: seeded(n) }).tonic)
    expect(keys('1.5')).toEqual(['C', 'G', 'F', 'D', 'C'])
    expect(keys('2.7')).toEqual(['C', 'F', 'G', 'A', 'C'])
    // A new day starts on the next key.
    expect(drillLine('1.5', { ...day, day: 1 }).tonic).toBe('G')
    expect(drillLine('1.5', day)).toMatchObject({ bars: 4, perBeat: 4, view: 'melody' })
    expect(drillLine('2.7', day)).toMatchObject({ bars: 4, perBeat: 3 })
  })
  it('check eight bars on their notes alone', () => {
    for (const unit of ['1.5', '2.7'] as const)
      expect(checkLine(unit, { tonic: 'C' })).toMatchObject({ bars: 8, mark: { notes: 0.9 } })
  })
})

describe('the study (1.7)', () => {
  it('goes four bars at a time, then whole; the check is all of it', () => {
    const bars = [0, 1, 2, 3, 4, 5].map((n) => drillLine('1.7', { ...day, n }))
    expect(bars.map((l) => l.bars)).toEqual([4, 4, 4, 4, 16, 4])
    expect(bars.map((l) => l.title)).toEqual([
      'Bars 1–4',
      'Bars 5–8',
      'Bars 9–12',
      'Bars 13–16',
      'The whole study',
      'Bars 1–4',
    ])
    expect(checkLine('1.7', { tonic: 'C' }).bars).toBe(16)
  })
})

describe('the boxes (2.1)', () => {
  it('joins the five one day, then takes one box in threes and in fours', () => {
    const run = (d: number, tonic = 'A') => drillLine('2.1', { ...day, tonic, day: d })
    expect(run(0).title).toBe('A minor pentatonic, five boxes joined')
    expect(run(0).detail).toBe('Up the neck and back, frets 5–17')
    expect(run(1)).toMatchObject({ title: 'A minor pentatonic in threes', detail: 'Box 1, frets 5–8' })
    expect(names(run(1), 6)).toBe('A C D C D E')
    expect(run(2)).toMatchObject({ title: 'A minor pentatonic in fours', detail: 'Box 1, frets 5–8' })
    expect(run(4).detail).toBe('Box 2, frets 7–10')
    // Db minor would need Fb and double flats: the week plays C# minor.
    expect(run(1, 'Db').title).toBe('C# minor pentatonic in threes')
  })
  it('checks the joined boxes in the week’s key', () => {
    expect(checkLine('2.1', { tonic: 'A' })).toMatchObject({
      notes: drillLine('2.1', { ...day, tonic: 'A' }).notes,
      mark: { notes: 0.95, time: 0.8 },
    })
  })
})

describe('every line', () => {
  it('starts at 0, fits its bars, and runs at the tempo its check names', () => {
    for (const unit of ['1.3', '1.4', '1.5', '1.7', '2.1', '2.7'] as const) {
      expect(isLineUnit(unit)).toBe(true)
      const says = /at (\d+) bpm/.exec(unitOf(unit).check.task)
      expect(LINE_BPM[unit]).toBe(Number(says![1]))
      for (const tonic of MAJOR_KEYS)
        for (let d = 0; d < 15; d++) {
          const l = drillLine(unit, { tonic, day: d, n: d, clean: d, random: seeded(d) })
          const end = Math.max(...l.notes.map((n) => n.at + n.dur))
          expect(end).toBeLessThanOrEqual(l.bars * 4 * l.perBeat)
          expect(end).toBeGreaterThan((l.bars - 1) * 4 * l.perBeat)
        }
    }
    expect(isLineUnit('1.1')).toBe(false)
  })
})

describe('resultWords', () => {
  const r = { pass: false, right: 24, of: 24, onTime: 18 }
  it('says what was off, or what was heard', () => {
    expect(resultWords({ ...r, right: 21, work: 'notes' }, 'notes')).toBe('Heard 21 of 24 notes')
    expect(resultWords({ ...r, work: 'time' }, 'notes')).toBe('18 of 24 notes on time')
    expect(resultWords({ ...r, work: 'rests' }, 'hits')).toBe('Heard 24 of 24 hits, and more in the rests')
    expect(resultWords({ ...r, work: 'calibrate' }, 'hits')).toBe(
      'Heard 24 of 24 hits. Timing needs latency calibrated',
    )
    expect(resultWords({ ...r, pass: true, onTime: 22 }, 'notes', true)).toBe(
      'Heard 24 of 24 notes, 22 on time',
    )
    expect(resultWords({ ...r, pass: true }, 'notes')).toBe('Heard 24 of 24 notes')
  })
})
