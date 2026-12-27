import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { lickNotes, SAMPLE_LICKS, type Lick } from '../theory/licks'
import { addDays } from './calendar'
import { levelLicks } from './curriculum'
import {
  learnedLicks,
  lickExercise,
  lickOfTheDay,
  lickShape,
  parseLickExercise,
  passedSteps,
  techniqueFor,
  variationFor,
} from './vocab'

const lick = (id: string, over: Partial<Lick> = {}): Lick => ({
  id,
  title: id,
  style: 'blues',
  tonic: 'A',
  scale: 'minor-pentatonic',
  tab: '',
  techniques: [],
  fits: '1-7',
  difficulty: 1,
  level: 2,
  ...over,
})
let t = 0
const at = (exercise: string, result: Attempt['result'] = 'pass'): Attempt => ({
  exercise,
  item: '',
  time: ++t,
  result,
  source: 'mic',
})

describe('lick exercises', () => {
  it('names and parses lick-<id>-<step>, ids with hyphens included', () => {
    expect(lickExercise('slow-burn-2', 'positions')).toBe('lick-slow-burn-2-positions')
    expect(parseLickExercise('lick-slow-burn-2-positions')).toEqual({ id: 'slow-burn-2', step: 'positions' })
    expect(parseLickExercise('lick-x-burst')).toBeUndefined()
    expect(parseLickExercise('ear-call')).toBeUndefined()
  })

  it('counts a step passed by the mic or by Matt, never by an unsure or a miss', () => {
    const tries = [
      at('lick-a-slow', 'unsure'),
      at('lick-a-positions', 'miss'),
      at('lick-a-keys'),
      at('lick-b-slow'),
    ]
    expect([...passedSteps('a', tries)]).toEqual(['keys'])
  })
})

describe('lickOfTheDay', () => {
  const pool = [lick('a'), lick('b'), lick('c')]

  it('is the first lick whose steps 1–3 have not all passed, at its first missing step', () => {
    expect(lickOfTheDay(pool, [])).toEqual({ lick: pool[0], step: 'slow' })
    const tries = [at('lick-a-slow'), at('lick-a-positions'), at('lick-a-keys'), at('lick-b-slow')]
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[1], step: 'positions' })
  })

  it('stays on a lick until steps 1–3 pass, whatever steps 4 and 5 did', () => {
    const tries = [at('lick-a-slow'), at('lick-a-solo'), at('lick-a-variation')]
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[0], step: 'positions' })
  })

  it('revisits the lick played longest ago, in three keys, once every lick is learned', () => {
    const tries = ['c', 'a', 'b'].flatMap((id) =>
      (['slow', 'positions', 'keys'] as const).map((s) => at(lickExercise(id, s))),
    )
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[2], step: 'keys' })
  })

  it('has nothing to offer from an empty pool', () => {
    expect(lickOfTheDay([], [])).toBeUndefined()
  })

  it('puts a lick in the review deck once steps 1–3 pass', () => {
    const tries = [at('lick-b-slow'), at('lick-b-positions'), at('lick-b-keys'), at('lick-a-slow')]
    expect(learnedLicks(pool, tries)).toEqual(['lick:b'])
  })
})

describe('levelLicks', () => {
  const catalog = [
    lick('blues-hard', { difficulty: 3 }),
    lick('blues-easy'),
    lick('funk', { style: 'funk', difficulty: 2, level: 4 }),
    lick('country', { style: 'country', level: 4 }),
    lick('mayer', { style: 'mayer', level: 4 }),
    lick('soul', { style: 'neo-soul', level: 5 }),
  ]
  const ids = (s: Parameters<typeof levelLicks>[0]) => levelLicks(s, catalog).map((l) => l.id)

  it('draws each level’s styles, easiest first', () => {
    expect(ids(1)).toEqual(['blues-easy'])
    expect(ids(2)).toEqual(['blues-easy', 'blues-hard'])
    expect(ids(3)).toEqual(['blues-easy'])
    expect(ids(4)).toEqual(['country', 'mayer', 'funk'])
    expect(ids(5)).toEqual(['soul'])
    expect(ids(6)).toEqual(['soul'])
  })

  it('starts level 8 on the latest level’s licks, not level 1’s easiest again', () => {
    expect(ids(7)).toEqual(['soul', 'country', 'mayer', 'funk', 'blues-easy', 'blues-hard'])
    expect(levelLicks(8, [...catalog, lick('own', { level: 8, difficulty: 3 })])[0]!.id).toBe('own')
  })
})

describe('techniqueFor', () => {
  const bendy = lick('b', { techniques: ['bend', 'vibrato'] })
  const monday = '2026-12-07'
  const tuesday = '2026-12-08'

  it('opens with the lick’s first technique on electric, vibrato when it names none', () => {
    expect(techniqueFor(bendy, 'electric', 2, monday)).toBe('bend')
    expect(techniqueFor(lick('plain'), 'electric', 2, monday)).toBe('vibrato')
    expect(techniqueFor(undefined, 'electric', 1, monday)).toBe('vibrato')
  })

  it('works on double stops at level 4 on electric', () => {
    expect(techniqueFor(bendy, 'electric', 4, monday)).toBe('double-stop')
  })

  it('swaps in Travis picking or fingerstyle on acoustic days (Travis at level 4)', () => {
    expect([monday, tuesday].map((d) => techniqueFor(bendy, 'acoustic', 2, d))).toEqual([
      'travis',
      'fingerstyle',
    ])
    expect(techniqueFor(bendy, 'acoustic', 4, tuesday)).toBe('travis')
  })
})

describe('lickShape', () => {
  it('is the pitches the lick settles on: a bend’s target and its release, the top of a double stop', () => {
    // B 8 5, G 7b9r7 5, D 7~ in A.
    expect(lickShape(lickNotes(SAMPLE_LICKS[0]!))).toEqual([67, 64, 64, 62, 60, 57])
    // The neo-soul line's B 10 under e 9 is a double stop: its top note (C#5) only.
    expect(lickShape(lickNotes(SAMPLE_LICKS[2]!))).toEqual([64, 66, 69, 71, 73, 66, 62])
  })

  it('leaves muted notes out', () => {
    const funk = lickNotes(SAMPLE_LICKS[1]!)
    expect(lickShape(funk)).toHaveLength(funk.filter((n) => !n.tech.includes('mute')).length)
  })
})

describe('variationFor', () => {
  const blues = SAMPLE_LICKS[0]!
  const days = [0, 1, 2, 3, 4, 5].map((d) => variationFor(blues, 'C', addDays('2026-12-07', d)))

  it('suggests one mutation a day, in turn', () => {
    expect(days.map((v) => v.words)).toEqual([
      'Move it an 8th later',
      'Move it a beat later',
      'Turn it upside down',
      'Play only its first half',
      'Play only its last half',
      'Move it an 8th later',
    ])
  })

  it('works on the lick in the key asked, on the lick’s own grid', () => {
    const home = lickNotes(blues, 'C')
    // A triplet lick: an 8th is one step, a beat three.
    expect(days[0]!.notes.map((n) => n.at)).toEqual(home.map((n) => n.at + 1))
    expect(days[1]!.notes.map((n) => n.at)).toEqual(home.map((n) => n.at + 3))
    expect(days[2]!.notes.map((n) => n.midi)).not.toEqual(home.map((n) => n.midi))
    expect(new Set(days[3]!.notes.map((n) => n.at)).size).toBe(3)
    expect(days[4]!.notes.at(-1)!.midi).toBe(home.at(-1)!.midi)
  })
})
