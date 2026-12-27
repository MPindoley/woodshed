import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { chord, type QualityId } from './chords'
import { degreeToInterval } from './intervals'
import { LICKS } from './lick-catalog'
import { formatTab, lickNotes, parseTab, SAMPLE_LICKS, type Lick, type LickNote } from './licks'
import { displace, invert, retarget, truncate } from './mutate'
import { parseNashville, realize } from './numbers'
import { SCALES } from './scales'

/** Six tab lines from the given ones, high E first, padded with dashes to whole 3-character steps. */
const tab = (...lines: string[]) => {
  const rows = [...lines, ...Array<string>(6 - lines.length).fill('')]
  const width = Math.ceil(Math.max(1, ...rows.map((l) => l.length)) / 3) * 3
  return rows.map((l) => l.padEnd(width, '-')).join('\n')
}
const onsets = (ns: LickNote[]) => [...new Set(ns.map((n) => n.at))]

/**
 * On the grid and in the scale, and a tab that reads back to the same notes. The one exception: a bend-release on a
 * two-digit fret can outgrow the 2 steps the blues lick gives it, and then formatTab says so.
 */
function holds(notes: LickNote[], l: Lick, scale = true) {
  for (const n of notes) {
    expect(Number.isInteger(n.at) && n.at >= 0 && Number.isInteger(n.dur) && n.dur > 0).toBe(true)
    if (scale) expect(SCALES[l.scale].formula).toContain(n.degree)
  }
  let text: string
  try {
    text = formatTab(notes, l.perBeat)
  } catch (e) {
    expect(l.id).toBe('blues-bend-release')
    expect(String(e)).toMatch(/Can't write this as tab: \d+b\d\dr\d+ on the \w string needs 3 steps/)
    return
  }
  expect(parseTab(text, l.tonic, l.scale)).toEqual(notes)
}

describe.each(SAMPLE_LICKS.map((l) => [l.id, l] as const))('%s', (_, l) => {
  const notes = lickNotes(l)

  it('displaces by an 8th or a beat, the notes in order', () => {
    for (const steps of [2, 4]) {
      const moved = displace(notes, steps)
      expect(moved.map((n) => n.at)).toEqual(notes.map((n) => n.at + steps))
      expect(moved.map((n) => [n.string, n.fret, n.midi, n.dur, n.tech])).toEqual(
        notes.map((n) => [n.string, n.fret, n.midi, n.dur, n.tech]),
      )
      holds(moved, l)
    }
  })

  it('inverts around the first note, each note snapped to the nearest scale tone', () => {
    const inv = invert(notes, l.tonic, l)
    expect(inv[0]!.midi).toBe(notes[0]!.midi)
    expect(onsets(inv)).toEqual(onsets(notes))
    expect(inv.map((n) => [n.at, n.dur])).toEqual(notes.map((n) => [n.at, n.dur]))
    const mirror = (o: LickNote) => 2 * notes[0]!.midi - o.midi
    // The last note goes on to the nearest chord tone (tested below).
    for (const n of inv.filter((n) => n.at < notes.at(-1)!.at))
      expect(notes.some((o) => o.at === n.at && Math.abs(n.midi - mirror(o)) <= 1)).toBe(true)
    holds(inv, l)
  })

  it('truncates to the first or last n onsets, keeping the beat', () => {
    const cols = onsets(notes)
    const first = truncate(notes, 3, 'start', l.perBeat)
    expect(onsets(first)).toEqual(cols.slice(0, 3))
    holds(first, l)
    const last = truncate(notes, 3, 'end', l.perBeat)
    const beat = l.perBeat ?? 4
    const shift = cols.at(-3)! - onsets(last)[0]!
    expect(shift % beat).toBe(0)
    expect(onsets(last)[0]).toBeLessThan(beat)
    expect(onsets(last)).toEqual(cols.slice(-3).map((a) => a - shift))
    holds(last, l)
  })

  it.each([
    ['D', '7'],
    ['F', 'maj7'],
    ['B', 'min'],
    ['Ab', 'm7b5'],
  ] as const)('moves to %s%s: the last note on its nearest chord tone, the shape kept', (root, quality) => {
    const moved = retarget(notes, l.tonic, { root, quality: quality as QualityId }, l.scale)
    const tones = chord(root, quality).notes.map((n) => Note.chroma(n.note))
    expect(tones).toContain(moved.at(-1)!.midi % 12)
    const k = moved[0]!.midi - notes[0]!.midi
    expect(Math.min(...[k, k - 12, k + 12].map(Math.abs))).toBeLessThanOrEqual(6)
    expect(moved.map((n) => n.midi - k)).toEqual(notes.map((n) => n.midi))
    expect(moved.map((n, i) => [n.string, n.fret - notes[i]!.fret, n.at, n.dur, n.tech])).toEqual(
      notes.map((n) => [n.string, k, n.at, n.dur, n.tech]),
    )
    holds(moved, l, false)
  })
})

describe('mutations', () => {
  const blues = SAMPLE_LICKS.find((l) => l.id === 'blues-bend-release')!
  const funk = SAMPLE_LICKS.find((l) => l.id === 'funk-sixteenths')!
  const pent = { scale: 'minor-pentatonic', fits: '1-7' } as const

  it('mirrors the intervals: up a b3 becomes down to the nearest scale tone', () => {
    // A4, up to C5, down to G4 in A minor pentatonic.
    const inv = invert(parseTab(tab('5--8', '------8'), 'A', 'minor-pentatonic'), 'A', pent)
    expect(inv.map((n) => [n.midi, n.degree, n.note])).toEqual([
      [69, '1', 'A'],
      [67, 'b7', 'G'],
      [72, 'b3', 'C'],
    ])
  })

  it('flips slurs with the motion', () => {
    const inv = invert(parseTab(tab('', '', '5h-7'), 'A', 'minor-pentatonic'), 'A', pent)
    expect(inv.map((n) => n.midi)).toEqual([60, 57])
    expect(inv[0]!.tech).toEqual(['pull'])
  })

  it('ends an inverted lick on a tone of the chord it fits, in its scale: a held bend by its target', () => {
    for (const l of LICKS)
      for (const tonic of [l.tonic, 'Eb']) {
        const inv = invert(lickNotes(l, tonic), tonic, l)
        const c = realize(parseNashville(l.fits), tonic)[0]!
        const chroma = (note: string) => Note.chroma(note)
        const chordTones = chord(c.root, c.quality).notes.map((n) => chroma(n.note))
        const scaleTones = SCALES[l.scale].formula.map((d) =>
          chroma(Note.transpose(tonic, degreeToInterval(d))),
        )
        const last = inv.filter((n) => n.at === inv.at(-1)!.at)
        for (const n of last) {
          const heard = (n.midi + (n.bend && !n.tech.includes('release') ? n.bend : 0)) % 12
          expect(chordTones, `${l.id} in ${tonic}`).toContain(heard)
          expect(scaleTones, `${l.id} in ${tonic}`).toContain(heard)
        }
        // No bend is lost to the snap when the lick ends on one.
        const bent = lickNotes(l, tonic).at(-1)!.bend
        if (bent)
          expect(
            last.some((n) => n.bend),
            `${l.id} in ${tonic}`,
          ).toBe(true)
      }
  })

  it('drops a slur whose next note was cut', () => {
    const notes = lickNotes(funk)
    const upToHammer = onsets(notes).indexOf(notes.find((n) => n.tech.includes('hammer'))!.at) + 1
    const cut = truncate(notes, upToHammer, 'start')
    expect(cut.some((n) => n.tech.includes('hammer'))).toBe(false)
    holds(cut, funk)
  })

  it('keeps a lick that already ends on a chord tone where it is', () => {
    const notes = lickNotes(blues)
    expect(retarget(notes, 'A', { root: 'A', quality: '7' }, blues.scale)).toEqual(notes)
  })

  it('takes the smaller move to the chord, a tie going down', () => {
    // The blues lick ends on A; over C major the nearest tone is G (down 2), over Bb major Bb (up 1).
    const notes = lickNotes(blues)
    expect(
      retarget(notes, 'A', { root: 'C', quality: 'maj' }, blues.scale).at(-1)!.midi - notes.at(-1)!.midi,
    ).toBe(-2)
    expect(
      retarget(notes, 'A', { root: 'Bb', quality: 'maj' }, blues.scale).at(-1)!.midi - notes.at(-1)!.midi,
    ).toBe(1)
    // Over B major, B up 2 beats F# down 3; over G major, G down 2 ties B up 2 and goes down.
    expect(
      retarget(notes, 'A', { root: 'B', quality: 'maj' }, blues.scale).at(-1)!.midi - notes.at(-1)!.midi,
    ).toBe(2)
    expect(
      retarget(notes, 'A', { root: 'G', quality: 'maj' }, blues.scale).at(-1)!.midi - notes.at(-1)!.midi,
    ).toBe(-2)
  })

  it('spells the moved notes in the lick’s scale: a blues ♭5 stays D♭, never C♯', () => {
    const walk = LICKS.find((l) => l.id === 'unison-bend-walk-down')!
    const moved = retarget(lickNotes(walk), 'G', { root: 'A', quality: 'm7b5' }, walk.scale)
    const flat5 = moved.filter((n) => n.midi % 12 === 1)
    expect(flat5.length).toBeGreaterThan(0)
    expect(flat5.map((n) => [n.degree, n.note])).toEqual(flat5.map(() => ['b5', 'Db']))
  })

  it('never puts a mutation behind the capo', () => {
    const notes = lickNotes(blues, 'A', undefined, 5)
    const inverted = invert(notes, 'A', blues, 5)
    const moved = retarget(notes, 'A', { root: 'G', quality: 'maj' }, blues.scale, 5)
    for (const n of [...inverted, ...moved]) expect(n.fret).toBeGreaterThanOrEqual(5)
  })

  it('cannot displace a lick before its start or keep fewer than one note', () => {
    expect(() => displace(lickNotes(blues), -2)).toThrow(RangeError)
    expect(() => truncate(lickNotes(blues), 0, 'end')).toThrow(RangeError)
    expect(truncate(lickNotes(blues), 99, 'end')).toEqual(lickNotes(blues))
  })
})
