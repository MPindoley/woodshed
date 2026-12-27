import { Interval, Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { STAGES, stageLicks } from '../practice/curriculum'
import { chord } from './chords'
import { degreeToInterval } from './intervals'
import { LICKS } from './lick-catalog'
import {
  formatTab,
  lickNotes,
  lickPositions,
  parseTab,
  SAMPLE_LICKS,
  type Lick,
  type LickNote,
  type LickStyle,
  type LickTechnique,
} from './licks'
import { parseNashville, realize } from './numbers'
import { MAJOR_KEYS, SCALES } from './scales'

const mod = (n: number, m: number) => ((n % m) + m) % m
const chroma = (note: string) => Note.chroma(note)!
const notesOf = (l: Lick) => parseTab(l.tab, l.tonic, l.scale)
const muted = (n: LickNote) => n.tech.includes('mute')
const pitched = (l: Lick) => notesOf(l).filter((n) => !muted(n))
const perBeat = (l: Lick) => l.perBeat ?? 4
/** The pitch a note ends on: a held bend sounds its target. */
const sounding = (n: LickNote) => n.midi + (n.bend && !n.tech.includes('release') ? n.bend : 0)
const tones = (l: Lick) =>
  new Set(
    SCALES[l.scale].formula.map((d) => mod(chroma(l.tonic) + Interval.semitones(degreeToInterval(d))!, 12)),
  )
const chordTones = (l: Lick) => {
  const [c, ...more] = realize(parseNashville(l.fits), l.tonic)
  if (!c || more.length) throw new Error(`${l.id} fits one chord, not "${l.fits}"`)
  return new Set(chord(c.root, c.quality).notes.map((n) => chroma(n.note)))
}
const fingering = (ns: LickNote[]) => ns.map((n) => `${n.string}:${n.fret}`).join()
/** Semitone steps between successive notes, in time order. */
const shape = (l: Lick) => {
  const ms = notesOf(l).map((n) => n.midi)
  return ms
    .slice(1)
    .map((m, i) => m - ms[i]!)
    .join()
}
/** The next keys around the circle of fifths: step 3's three keys. */
const nextKeys = (tonic: string) => {
  const i = MAJOR_KEYS.indexOf(tonic as (typeof MAJOR_KEYS)[number])
  if (i < 0) throw new Error(`${tonic} is not one of the keys offered`)
  return [1, 2, 3].map((k) => MAJOR_KEYS[(i + k) % 12]!)
}

/** What the tab itself shows, per tag. Rakes and hybrid picking are intent, checked on their own below. */
const SHOWN: [LickTechnique, (ns: LickNote[]) => boolean][] = [
  ['bend', (ns) => ns.some((n) => n.tech.includes('bend'))],
  ['vibrato', (ns) => ns.some((n) => n.tech.includes('vibrato'))],
  ['slide', (ns) => ns.some((n) => n.tech.some((t) => t.startsWith('slide')))],
  ['legato', (ns) => ns.some((n) => n.tech.includes('hammer') || n.tech.includes('pull'))],
  ['mute', (ns) => ns.some(muted)],
  ['double-stop', (ns) => ns.some((n) => ns.some((m) => m !== n && m.at === n.at))],
]

const each = it.each(LICKS.map((l) => [l.id, l] as const))

describe('LICKS', () => {
  it('holds 30 licks, split by style as the plan says', () => {
    const count = (s: LickStyle) => LICKS.filter((l) => l.style === s).length
    expect(LICKS.length).toBe(30)
    expect(['blues', 'mayer', 'funk', 'country', 'neo-soul'].map((s) => count(s as LickStyle))).toEqual([
      10, 6, 5, 4, 5,
    ])
  })

  it('spreads difficulty about a third each within a style, blues with at least 4 easy ones', () => {
    for (const style of new Set(LICKS.map((l) => l.style))) {
      const ls = LICKS.filter((l) => l.style === style)
      for (const d of [1, 2, 3]) {
        const n = ls.filter((l) => l.difficulty === d).length
        expect(n, `${style} at ${d}`).toBeGreaterThanOrEqual(Math.floor(ls.length / 3))
        expect(n, `${style} at ${d}`).toBeLessThanOrEqual(Math.ceil(ls.length / 3))
      }
    }
    expect(LICKS.filter((l) => l.style === 'blues' && l.difficulty === 1).length).toBeGreaterThanOrEqual(4)
  })

  it('has unique kebab-case word ids, none a sample lick id', () => {
    const ids = LICKS.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    for (const s of SAMPLE_LICKS) expect(ids).not.toContain(s.id)
  })

  it('never names an artist in a title', () => {
    for (const l of LICKS) expect(l.title).not.toMatch(/\b(mayer|tomo|fujita|hendrix|vaughan|king)\b/i)
  })

  it('gives no two licks (samples included) the same interval shape', () => {
    const all = [...LICKS, ...SAMPLE_LICKS]
    expect(new Set(all.map(shape)).size).toBe(all.length)
  })

  it('names as its stage the first stage whose pool holds it, and every stage has a pool', () => {
    for (const l of LICKS)
      expect(l.stage, l.id).toBe(STAGES.find((s) => stageLicks(s.id, LICKS).includes(l))?.id)
    for (const s of STAGES) expect(stageLicks(s.id, LICKS).length, `stage ${s.id}`).toBeGreaterThan(0)
  })
})

describe('each lick', () => {
  each('%s is canonical tab, 1 or 2 bars, starting on the first step', (_, l) => {
    const ns = notesOf(l)
    expect(formatTab(ns, l.perBeat)).toBe(l.tab)
    const steps = l.tab.split('\n')[0]!.slice(2).replaceAll('|', '').length / 3
    expect([4, 8].map((beats) => beats * perBeat(l))).toContain(steps)
    expect(ns[0]!.at).toBe(0)
    expect(l.own).toBeUndefined()
  })

  each('%s stays in its scale but for up to 2 passing tones', (_, l) => {
    const inScale = tones(l)
    const ns = pitched(l)
    const outside = ns.filter((n) => !inScale.has(mod(n.midi, 12)))
    expect(outside.length).toBeLessThanOrEqual(2)
    for (const o of outside) {
      const off = mod(o.midi - chroma(l.tonic), 12)
      const i = ns.indexOf(o)
      const neighbour = [ns[i - 1], ns[i + 1]].some(
        (m) => m && Math.abs(m.midi - o.midi) === 1 && inScale.has(mod(m.midi, 12)),
      )
      const blue = off === 6 || (off === 3 && SCALES[l.scale].tonic === 'major')
      expect(blue || neighbour, `${l.id}: ${o.note} at step ${o.at}`).toBe(true)
    }
  })

  each('%s bends to a scale tone or a tone of the chord it fits', (_, l) => {
    const ok = new Set([...tones(l), ...chordTones(l)])
    for (const n of notesOf(l).filter((n) => n.bend))
      expect(ok.has(mod(n.midi + n.bend!, 12)), `${l.id}: ${n.note} bent ${n.bend}`).toBe(true)
  })

  each('%s ends on a tone of the chord it fits', (_, l) => {
    const ns = pitched(l)
    const last = ns.filter((n) => n.at === ns.at(-1)!.at)
    for (const n of last)
      expect(chordTones(l).has(mod(sounding(n), 12)), `${l.id} ends on ${n.note}`).toBe(true)
  })

  each('%s is tagged with what its tab shows, the main technique first', (_, l) => {
    const ns = notesOf(l)
    for (const [tag, shown] of SHOWN) expect(l.techniques.includes(tag), `${l.id} ${tag}`).toBe(shown(ns))
    expect(new Set(l.techniques).size).toBe(l.techniques.length)
    // Today opens the block with the first technique; muting has no Technique Lab drill.
    expect(l.techniques[0]).not.toBe('mute')
  })

  each('%s rakes into a note and hybrid-picks across a skipped string when it says so', (_, l) => {
    const ns = notesOf(l)
    const rake = ns.some(
      (n, i) => muted(n) && ns[i + 1] && !muted(ns[i + 1]!) && Math.abs(n.string - ns[i + 1]!.string) === 1,
    )
    if (l.techniques.includes('rake')) expect(rake).toBe(true)
    const ps = pitched(l)
    const skip = ps.some((n, i) => i > 0 && Math.abs(n.string - ps[i - 1]!.string) >= 2)
    if (l.techniques.includes('hybrid')) expect(skip).toBe(true)
  })

  each('%s is playable in its home position: one 5-fret window, each beat within 4 frets', (_, l) => {
    const ns = notesOf(l)
    const span = (xs: LickNote[]) => {
      const frets = xs.map((n) => n.fret).filter((f) => f > 0)
      return frets.length ? Math.max(...frets) - Math.min(...frets) : 0
    }
    expect(span(ns)).toBeLessThanOrEqual(4)
    for (const beat of new Set(ns.map((n) => Math.floor(n.at / perBeat(l)))))
      expect(
        span(ns.filter((n) => Math.floor(n.at / perBeat(l)) === beat)),
        `${l.id} beat ${beat + 1}`,
      ).toBeLessThanOrEqual(3)
    for (const at of new Set(ns.map((n) => n.at))) {
      const col = ns.filter((n) => n.at === at)
      // Low string first: the pitch rises with the strings, no unisons.
      for (let i = 1; i < col.length; i++) expect(col[i]!.midi).toBeGreaterThan(col[i - 1]!.midi)
    }
  })

  // Fewer than 3 where the neck has no more: a whole-step bend sits on strings 1–3, and a slur needs its string.
  each('%s re-fingers into up to 3 playable positions, at home and in the next three keys', (_, l) => {
    const marks = (ns: LickNote[]) => ns.flatMap((n) => n.tech).join()
    const thickBend = (ns: LickNote[]) => ns.some((n) => (n.bend ?? 0) >= 2 && n.string >= 4)
    for (const key of [l.tonic, ...nextKeys(l.tonic)])
      for (const capo of [0, 7]) {
        const at = `${l.id} in ${key}, capo ${capo}`
        const ps = lickPositions(l, key, capo)
        const home = lickNotes(l, key, undefined, capo)
        expect(ps.length, at).toBeLessThanOrEqual(3)
        expect(ps.map((p) => fingering(p.notes))).toContain(fingering(home))
        expect(new Set(ps.map((p) => fingering(p.notes))).size).toBe(ps.length)
        for (const p of ps) {
          if (!thickBend(notesOf(l))) expect(thickBend(p.notes), at).toBe(false)
          expect(marks(p.notes), at).toBe(marks(notesOf(l)))
          expect(new Set(p.notes.map((n, i) => n.midi - home[i]!.midi)).size, at).toBe(1)
          for (const n of p.notes) expect(n.fret >= capo && n.fret <= 22, at).toBe(true)
          if (fingering(p.notes) !== fingering(home))
            for (const n of p.notes)
              expect(n.fret >= p.window && n.fret <= p.window + 4 && n.fret <= 17, at).toBe(true)
        }
      }
  })

  each('%s moves to the next three keys around the circle', (_, l) => {
    const home = notesOf(l)
    for (const key of nextKeys(l.tonic)) {
      const moved = lickNotes(l, key)
      expect(moved.map((n) => [n.degree, n.at, n.dur, n.tech, n.bend])).toEqual(
        home.map((n) => [n.degree, n.at, n.dur, n.tech, n.bend]),
      )
      for (const n of moved) {
        expect(n.note).toBe(Note.transpose(key, degreeToInterval(n.degree)))
        expect(n.fret >= 0 && n.fret <= 22).toBe(true)
      }
    }
  })

  each('%s writes back as tab in all 12 keys', (_, l) => {
    for (const key of MAJOR_KEYS) {
      const moved = lickNotes(l, key)
      expect(parseTab(formatTab(moved, l.perBeat), key, l.scale), `${l.id} in ${key}`).toEqual(moved)
    }
  })
})
