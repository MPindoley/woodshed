import { describe, expect, it } from 'vitest'
import { pickTracker } from '../../audio/dsp/track'
import { TUNINGS } from '../../theory/fretboard'
import { MAJOR_KEYS } from '../../theory/scales'
import { chart } from '../../theory/voicings'
import {
  bendNotes,
  chordShape,
  doubleStops,
  GUITAR_DRILLS,
  pattern,
  pickSince,
  rakeNote,
  slideNotes,
  TECH,
  trill,
  vibratoNote,
} from './drills'

const neck = { tuning: TUNINGS.standard, frets: 22, capo: 0 }
const names = (ns: { note: string }[]) => ns.map((n) => n.note).join(' ')

describe('technique drills', () => {
  it('names every drill, and each guitar lists its own', () => {
    for (const ids of Object.values(GUITAR_DRILLS)) for (const id of ids) expect(TECH[id].goal).toBeTruthy()
    expect(GUITAR_DRILLS.acoustic).toContain('travis')
    expect(GUITAR_DRILLS.electric).not.toContain('travis')
  })

  it('bends on the B string from a key note, the target that many semitones up and spelled from the key', () => {
    const whole = bendNotes('C', 2, neck)
    expect(whole.from).toMatchObject({ string: 2, note: 'D', degree: '2', fret: 15 })
    expect(whole.to).toMatchObject({ note: 'E', degree: '3', midi: whole.from.midi + 2, fret: 17 })
    const half = bendNotes('F#', 1, neck)
    expect([half.from.note, half.to.note]).toEqual(['A#', 'B'])
    expect(half.to.midi - half.from.midi).toBe(1)
    const big = bendNotes('Bb', 3, neck)
    expect([big.from.note, big.to.note]).toEqual(['C', 'Eb'])
    expect(big.from.fret).toBeGreaterThanOrEqual(5)
  })

  it('trills and slides between the 1 and 2 on the G string', () => {
    const t = trill('Eb', neck)
    expect(names(t)).toBe('Eb F Eb F Eb F Eb F')
    expect(t.map((n) => n.fret).slice(0, 2)).toEqual([8, 10])
    const s = slideNotes('G', neck)
    expect([s.from.fret, s.to.fret, s.to.midi - s.from.midi]).toEqual([12, 14, 2])
  })

  it('turns the double-stop walk round at the last fret', () => {
    const cs = doubleStops('C', 'thirds', { ...neck, capo: 7 })
    expect(cs.map(names)).toEqual(['C E', 'D F', 'E G', 'F A', 'E G', 'D F', 'C E'])
    // One more pair fits on 24 frets.
    expect(doubleStops('C', 'thirds', { ...neck, frets: 24, capo: 7 }).map(names)[4]).toBe('G B')
    for (const key of MAJOR_KEYS)
      for (const kind of ['thirds', 'sixths'] as const)
        for (const frets of [22, 24])
          for (let capo = 0; capo <= 11; capo++)
            for (const n of doubleStops(key, kind, { ...neck, frets, capo }).flat()) {
              expect(n.fret).toBeGreaterThanOrEqual(capo)
              expect(n.fret).toBeLessThanOrEqual(frets)
            }
  })

  it('walks diatonic 3rds on strings 3-2 and 6ths on strings 3-1 up to the 5 and back', () => {
    const thirds = doubleStops('C', 'thirds', neck)
    expect(thirds.map(names)).toEqual(['C E', 'D F', 'E G', 'F A', 'G B', 'F A', 'E G', 'D F', 'C E'])
    expect(thirds.map((p) => p.map((n) => `${n.string}:${n.fret}`).join(' ')).slice(0, 5)).toEqual([
      '3:5 2:5',
      '3:7 2:6',
      '3:9 2:8',
      '3:10 2:10',
      '3:12 2:12',
    ])
    const sixths = doubleStops('A', 'sixths', neck)
    expect(sixths.slice(0, 3).map(names)).toEqual(['A F#', 'B G#', 'C# A'])
    expect(sixths[0]!.map((n) => [n.string, n.fret])).toEqual([
      [3, 2],
      [1, 2],
    ])
    for (const p of sixths) expect(p[1]!.midi - p[0]!.midi).toBeGreaterThanOrEqual(8)
  })

  it('picks the tonic chord low on the neck, open where it can, and builds each picking pattern from it', () => {
    expect(chart({ frets: shapeFrets('C') })).toBe('x32010')
    expect(chart({ frets: shapeFrets('G') })).toBe('320003')
    const c = chordShape('C', neck)
    const strings = (ns: { string: number }[]) => ns.map((n) => n.string).join(' ')
    expect(strings(pattern(c, 'fingerstyle').flat())).toBe('5 3 2 1 2 3')
    expect(strings(pattern(c, 'hybrid').flat())).toBe('5 2 1 2 5 2 1 2')
    // The thumb alternates the root and the string above it on the beats; fingers fill the off-beats.
    expect(strings(pattern(c, 'travis').flat())).toBe('5 2 4 1 5 2 4 1')
    expect(strings(pattern(chordShape('G', neck), 'travis').flat())).toBe('6 2 4 1 6 2 4 1')
  })
})

describe('technique drills in any tuning and with any capo', () => {
  it('stay in standard tuning, whatever the neck is set to', () => {
    for (const tuning of Object.values(TUNINGS)) {
      const other = { ...neck, tuning }
      expect(chordShape('E', other)).toEqual(chordShape('E', neck))
      expect(bendNotes('E', 2, other)).toEqual(bendNotes('E', 2, neck))
      expect(doubleStops('E', 'sixths', other)).toEqual(doubleStops('E', 'sixths', neck))
    }
  })

  it('never bend, slide or shake a string that is open at the capo', () => {
    for (const key of MAJOR_KEYS)
      for (let capo = 0; capo <= 11; capo++) {
        const at = { ...neck, capo }
        const starts = [1, 2, 3].map((semis) => bendNotes(key, semis, at).from)
        for (const n of [...starts, vibratoNote(key, at), slideNotes(key, at).from, rakeNote(key, at)])
          expect(n.fret, `${key} capo ${capo}`).toBeGreaterThan(capo)
      }
  })

  it('always have a chord shape with every string the patterns pick', () => {
    for (const key of MAJOR_KEYS)
      for (let capo = 0; capo <= 9; capo++) {
        const shape = chordShape(key, { ...neck, capo })
        const at = `${key} capo ${capo}`
        expect(pattern(shape, 'fingerstyle'), at).toHaveLength(6)
        expect(pattern(shape, 'hybrid'), at).toHaveLength(8)
        expect(pattern(shape, 'travis'), at).toHaveLength(8)
        for (const n of shape) expect(n.fret >= capo && n.fret <= 22, at).toBe(true)
      }
  })
})

const shapeFrets = (key: string) => {
  const frets: (number | null)[] = [null, null, null, null, null, null]
  for (const n of chordShape(key, neck)) frets[6 - n.string] = n.fret
  return frets
}

describe('a try hears only its own picks', () => {
  it('counts a pick that starts after the try began: not the demo, not a note still ringing', () => {
    const next = pickTracker()
    const pitch = { freq: 329.6, midi: 64, cents: 0, clarity: 0.95 }
    const hop = (t: number, onset = false) => next({ t, pitch, onset: onset ? t : null }).track
    let track = hop(1, true)
    for (let t = 1.01; t < 2; t += 0.01) track = hop(t)
    // Graded at 1.5 s with the bend still ringing: the same pick goes on, and it is not this try's.
    expect(pickSince(track, 1.5)).toBe(false)
    expect(pickSince(track, 0)).toBe(true)
    track = hop(2.2, true)
    expect(pickSince(track, 1.5)).toBe(true)
    expect(pickSince([], 0)).toBe(false)
  })
})
