import { describe, expect, it } from 'vitest'
import {
  AREAS,
  areaAttempts,
  beforeAfter,
  cellOf,
  earAccuracy,
  earLabel,
  fretHeat,
  heatSummary,
  histogram,
  mastery,
  minutesByArea,
  tempoHistory,
  tempoLine,
  timingAttempts,
  timingByWeek,
} from './progress'
import type { Attempt } from '../data/db'
import type { UnitId } from './course'
import { at, attempt, attempts, seededPractice, session } from './progress.fixture'

const NOW = at('2026-12-20', 600)
/** The areas' scores alone. */
const scores = (xs: Attempt[], now = NOW) =>
  Object.fromEntries(Object.entries(mastery(xs, now)).map(([k, v]) => [k, v.score]))
const on = '2026-12-18'

describe('mastery', () => {
  it('names the seven areas with their targets, and has no data for any of them at first', () => {
    expect(AREAS.map((a) => a.id)).toEqual([
      'notes',
      'triads',
      'ear',
      'audiation',
      'soloing',
      'numbers',
      'groove',
    ])
    expect(AREAS.every((a) => a.name && a.target)).toBe(true)
    expect(Object.values(mastery([], NOW))).toEqual(Array(7).fill({ score: null, right: 0, tries: 0 }))
  })

  it('gives an area a score only from 20 graded tries on, and counts them until then', () => {
    expect(mastery(attempts('ear-degree-sing', on, 1, 1), NOW).audiation).toEqual({
      score: null,
      right: 1,
      tries: 1,
    })
    expect(mastery(attempts('solo-thirds', on, 19, 12), NOW).soloing).toMatchObject({
      score: null,
      right: 12,
    })
    expect(mastery(attempts('solo-thirds', on, 20, 18), NOW).soloing).toEqual({
      score: 100,
      right: 18,
      tries: 20,
    })
    // Tries that say nothing (an untimed groove rep) never push the graded ones out.
    const reps = [
      ...attempts('rhythm-gap', '2026-12-17', 20, 20, { bpm: 90, ms: 5 }),
      ...Array.from({ length: 40 }, (_, i) =>
        attempt('rhythm-gap', { time: at(on, i), bpm: 60, result: 'unsure' }),
      ),
    ]
    expect(mastery(reps, NOW).groove).toEqual({ score: 100, right: 20, tries: 20 })
  })

  it('scores notes by finds and their speed: under 2 s is full marks', () => {
    const finds = (pass: number, ms?: number) =>
      attempts('notes-find', on, 20, pass, { item: 'C on string 5', ...(ms !== undefined && { ms }) })
    expect(scores([...finds(20, 1500), ...finds(20, 1900)]).notes).toBe(100)
    expect(scores(finds(20, 4000)).notes).toBe(50)
    expect(scores(finds(10, 1000)).notes).toBe(50)
    // A pass with no time (graded by hand) earns half: the speed is unknown.
    expect(scores(finds(20)).notes).toBe(50)
  })

  it('looks only at the recent tries, and none after now', () => {
    const old = attempts('notes-find', '2026-11-01', 40, 0)
    const lately = attempts('notes-find', '2026-12-18', 40, 40, { ms: 1000 })
    expect(scores([...old, ...lately]).notes).toBe(100)
    expect(mastery(attempts('notes-find', '2026-12-21', 20, 20, { ms: 1000 }), NOW).notes.tries).toBe(0)
  })

  it('scores triads by accuracy and tempo toward 80 bpm', () => {
    expect(scores(attempts('triads-climb', on, 20, 20, { bpm: 80 })).triads).toBe(100)
    expect(scores(attempts('triads-find', on, 20, 10, { bpm: 80 })).triads).toBe(50)
    expect(scores(attempts('triads-progression', on, 20, 20, { bpm: 40 })).triads).toBe(50)
  })

  it('gives untimed triads half marks until the level 1 capstone (80 bpm) is passed, then full marks', () => {
    const climbs = attempts('triads-climb', on, 20, 20)
    expect(scores(climbs).triads).toBe(50)
    expect(scores([attempt('capstone-2', { result: 'miss' }), ...climbs.slice(1)]).triads).toBe(48)
    expect(scores([attempt('capstone-2'), ...climbs]).triads).toBe(100)
    // Passed long ago, it still counts: it isn't one of the 40 tries.
    const later = attempts('triads-climb', on, 40, 40)
    expect(scores([attempt('capstone-2'), ...later]).triads).toBe(100)
  })

  it('scores the ear by naming degrees against 90%, steps other than naming aside', () => {
    const named = [...attempts('ear-degree-name', on, 20, 18), ...attempts('ear-degree-sing', on, 20, 0)]
    expect(scores(named).ear).toBe(100)
    expect(scores(attempts('review-degree-name', on, 20, 9)).ear).toBe(50)
  })

  it('scores audiation by the chance of a sung answer within 3 tries', () => {
    // Half right: 1 − 0.5³ = 87.5% within 3 tries, of the 90% aimed for.
    expect(scores(attempts('ear-degree-sing', on, 20, 10)).audiation).toBe(97)
    expect(scores(attempts('ear-interval-sing', on, 20, 0)).audiation).toBe(0)
    // Sing to fret saves an unconfirmed answer as unsure: never a miss, so it says nothing.
    const sung = [
      attempt('ear-sing-play', { result: 'unsure', source: 'mic' }),
      ...attempts('ear-call-sing', on, 20, 20),
    ]
    expect(mastery(sung, NOW).audiation).toEqual({ score: 100, right: 20, tries: 20 })
  })

  it('scores soloing and numbers by takes and progressions passing, against 90%', () => {
    expect(scores(attempts('solo-thirds', on, 20, 18)).soloing).toBe(100)
    expect(scores(attempts('solo-guide', on, 20, 0)).soloing).toBe(0)
    // Lick steps count too; a variation is taken, not graded, so it stays out.
    const licks = [
      ...attempts('lick-flat-seven-bend-slow', on, 10, 10),
      ...attempts('lick-flat-seven-bend-solo', on, 10, 8),
      ...attempts('lick-flat-seven-bend-variation', on, 10, 10),
    ]
    expect(scores(licks).soloing).toBe(100)
    expect(areaAttempts(licks, NOW).soloing).toHaveLength(20)
    const heard = [...attempts('ear-progression', on, 12, 6), ...attempts('review-progression', on, 15, 6)]
    expect(scores(heard).numbers).toBe(49)
  })

  it('scores groove by clean reps at the ladder targets, an untimed rep saying nothing', () => {
    const reps = (exercise: string, bpm: number, result: 'pass' | 'unsure', timed = true) =>
      Array.from({ length: 20 }, () =>
        attempt(exercise, { bpm, result, source: 'mic', ...(timed && { ms: 5 }) }),
      )
    expect(scores([...reps('rhythm-motion', 100, 'pass'), ...reps('rhythm-gap', 90, 'pass')]).groove).toBe(
      100,
    )
    expect(scores(reps('rhythm-gap', 45, 'pass')).groove).toBe(50)
    expect(
      scores([...reps('rhythm-motion', 100, 'pass'), ...reps('rhythm-motion', 100, 'unsure')]).groove,
    ).toBe(50)
    expect(mastery(reps('rhythm-motion', 60, 'unsure', false), NOW).groove.tries).toBe(0)
  })

  it('counts the course’s drills in their area: rhythm lines and comping, the blues form, triad qualities', () => {
    const lines = attempts('unit-1.4', on, 20, 20, { bpm: 80 })
    expect(scores(lines).groove).toBe(100)
    expect(scores(attempts('unit-1.4', on, 20, 10, { bpm: 40 })).groove).toBe(25)
    // No tempo to aim for in the form drill: a chorus kept is full marks.
    expect(scores(attempts('unit-2.2', on, 20, 10)).groove).toBe(50)
    expect(scores(attempts('unit-2.6', on, 20, 20, { bpm: 45 })).groove).toBe(50)
    expect(scores(attempts('ear-quality-name', on, 20, 9)).ear).toBe(50)
  })

  it('counts no lesson question and no check, whose tries are already counted one by one', () => {
    const xs = [...attempts('lesson-1.1', on, 20, 0), ...attempts('check-1.4', on, 20, 0, { bpm: 80 })]
    expect(Object.values(mastery(xs, NOW)).every((v) => v.tries === 0)).toBe(true)
  })

  it('gives every area a score from a realistic history', () => {
    const { attempts } = seededPractice()
    const m = scores(attempts)
    for (const a of AREAS) if (a.id !== 'numbers') expect(m[a.id]).toBeGreaterThan(0)
    for (const v of Object.values(m)) if (v !== null) expect(v).toBeLessThanOrEqual(100)
  })
})

describe('tempoHistory', () => {
  it('keeps the best clean tempo of each day, oldest first, for an exercise or a prefix', () => {
    const rep = (date: string, bpm: number, result: 'pass' | 'unsure' = 'pass') =>
      attempt('ear-call-sing', { time: at(date), bpm, result })
    const reps = [
      rep('2026-12-15', 80),
      rep('2026-12-14', 72),
      rep('2026-12-14', 76),
      rep('2026-12-15', 88, 'unsure'),
    ]
    expect(tempoHistory(reps, 'ear-call')).toEqual([
      { date: '2026-12-14', bpm: 76 },
      { date: '2026-12-15', bpm: 80 },
    ])
    expect(tempoHistory(reps, 'rhythm-gap')).toEqual([])
  })

  it('charts a line longer than 12 weeks by the best of each Monday week', () => {
    const rep = (date: string, bpm: number) => attempt('rhythm-gap', { time: at(date), bpm })
    const twelve = [rep('2026-09-21', 60), rep('2026-09-23', 64), rep('2026-12-14', 80)]
    expect(tempoLine(twelve, 'rhythm-gap')).toEqual({
      weekly: false,
      points: [
        { date: '2026-09-21', bpm: 60 },
        { date: '2026-09-23', bpm: 64 },
        { date: '2026-12-14', bpm: 80 },
      ],
    })
    expect(tempoLine([...twelve, rep('2026-12-15', 76)], 'rhythm-gap')).toEqual({
      weekly: true,
      points: [
        { date: '2026-09-21', bpm: 64 },
        { date: '2026-12-14', bpm: 80 },
      ],
    })
    expect(tempoLine([], 'rhythm-gap')).toEqual({ weekly: false, points: [] })
  })
})

describe('earAccuracy', () => {
  it('tallies naming by degree in chromatic order and by interval in size order', () => {
    const named = [
      attempt('ear-degree-name', { item: '5 in G' }),
      attempt('review-degree-name', { item: 'b3 in C', result: 'miss' }),
      attempt('ear-degree-name', { item: 'b3 in D' }),
      attempt('ear-degree-name', { item: 'b5 in D' }),
      attempt('ear-degree-sing', { item: '1 in D' }),
      attempt('ear-interval-name', { item: 'P5 up' }),
      attempt('ear-interval-name', { item: 'm3 together', result: 'miss' }),
    ]
    expect(earAccuracy(named)).toEqual({
      degrees: [
        { label: 'b3', right: 1, tries: 2 },
        { label: 'b5', right: 1, tries: 1 },
        { label: '5', right: 1, tries: 1 },
      ],
      intervals: [
        { label: 'm3', right: 0, tries: 1 },
        { label: 'P5', right: 1, tries: 1 },
      ],
    })
  })
})

describe('timingByWeek', () => {
  it('buckets timing offsets by Monday week, oldest first, empty weeks included', () => {
    const timed = [
      attempt('rhythm-motion', { time: at('2026-12-07'), ms: -12, result: 'unsure' }),
      attempt('solo-thirds', { time: at('2026-12-20'), ms: 8 }),
      attempt('rhythm-gap', { time: at('2026-12-14'), ms: 3 }),
      attempt('rhythm-gap', { time: at('2026-11-29'), ms: 40 }), // before the weeks asked for
      attempt('notes-find', { time: at('2026-12-14'), ms: 1800 }), // a reaction time, not timing
      attempt('ear-call-play', { time: at('2026-12-14'), ms: 20 }), // unsigned: says nothing of rush or drag
      attempt('unit-1.4', { time: at('2026-12-07'), ms: -6 }),
      attempt('rhythm-gap', { time: at('2026-12-15') }), // uncalibrated: no offset
    ]
    expect(timingByWeek(timed, 3, '2026-12-20')).toEqual([
      { week: '2026-11-30', ms: [] },
      { week: '2026-12-07', ms: [-12, -6] },
      { week: '2026-12-14', ms: [3, 8] },
    ])
  })
})

describe('minutesByArea', () => {
  it('adds up the blocks played, by area', () => {
    const m = minutesByArea([
      session('2026-12-14', { tune: 1, groove: 4, review: 3, climb: 4, ear: 4, solo: 6, reflect: 2 }),
      { ...session('2026-12-15', { notes: 2, box: 2, vocab: 1, groove: 2.5 }), kind: 'check' },
      // Since Phase 7 the Vocabulary block is the lick of the day (the check's is its Sing-match).
      session('2026-12-16', { vocab: 6 }),
    ])
    expect(m).toEqual({
      notes: 2,
      triads: 6,
      ear: 4,
      audiation: 1,
      soloing: 12,
      numbers: 0,
      groove: 6.5,
      scales: 0,
      reading: 0,
      lessons: 0,
      other: 6,
    })
  })

  it('files the course’s blocks by what their unit works on', () => {
    const s = session('2026-12-14', { lesson: 3, read: 4 })
    const unit = (id: string, unit: UnitId, minutes: number) => ({ id, unit, seconds: 60 * minutes })
    const m = minutesByArea([
      { ...s, blocks: [...s.blocks, unit('unit', '1.1', 6), unit('groove', '1.4', 4)] },
      { ...s, blocks: [unit('unit', '1.2', 5), unit('ear', '1.6', 5)] },
      { ...s, blocks: [unit('unit', '1.3', 6), unit('read', '1.5', 4)] },
      { ...s, blocks: [unit('unit', '1.7', 2), unit('unit', '2.1', 1), unit('unit', '2.5', 7)] },
    ])
    expect(m).toEqual({
      notes: 6,
      triads: 5,
      ear: 5,
      audiation: 0,
      soloing: 7,
      numbers: 0,
      groove: 4,
      scales: 7,
      reading: 10,
      lessons: 3,
      other: 0,
    })
  })
})

describe('fretHeat', () => {
  it('places each find on its string and fret, with the median time of the timed finds', () => {
    const heat = fretHeat([
      attempt('notes-find', { item: 'C on string 5', ms: 1200 }),
      attempt('notes-find', { item: 'C on string 5', ms: 2000 }),
      attempt('notes-find', { item: 'C on string 5', result: 'miss' }),
      attempt('notes-find', { item: 'E on string 6' }),
      attempt('notes-find', { item: 'F# on string 1', result: 'miss' }),
      attempt('notes-find', { item: 'C anywhere', ms: 900 }), // no string saved: nowhere to put it
      attempt('triads-find', { item: 'C major, root position, strings 4-3-2' }),
    ])
    expect(Object.fromEntries(heat)).toEqual({
      '5:3': { right: 2, tries: 3, medianMs: 1600 },
      '6:0': { right: 1, tries: 1 },
      '1:2': { right: 0, tries: 1 },
    })
  })

  it('lists the positions in neck order, string 1 to 6 and each from the nut up, so Tab walks the map in order', () => {
    const heat = fretHeat(
      ['G on string 6', 'C on string 5', 'A on string 6', 'F on string 1', 'E on string 1'].map((item) =>
        attempt('notes-find', { item }),
      ),
    )
    expect([...heat.keys()]).toEqual(['1:0', '1:1', '5:3', '6:3', '6:5'])
  })
})

describe('the attempts behind each number', () => {
  it('lists the graded tries each area is scored from: its drills, the last 40 up to now', () => {
    const old = attempts('notes-find', '2026-11-01', 5, 5)
    const lately = attempts('notes-find', '2026-12-18', 40, 30, { ms: 1000 })
    const behind = areaAttempts(
      [
        ...old,
        ...lately,
        attempt('notes-find', { time: at('2026-12-21') }), // after now
        attempt('rhythm-gap', { bpm: 60, result: 'unsure' }), // untimed: says nothing
        attempt('rhythm-gap', { bpm: 60, result: 'unsure', ms: 40 }),
        attempt('ear-degree-sing', { item: '5 in G' }),
        attempt('ear-degree-name', { item: '5 in G' }),
      ],
      NOW,
    )
    expect(behind.notes).toEqual(lately)
    expect(behind.groove.map((a) => a.ms)).toEqual([40])
    expect(behind.ear.map((a) => a.exercise)).toEqual(['ear-degree-name'])
    expect(behind.audiation.map((a) => a.exercise)).toEqual(['ear-degree-sing'])
    expect(behind.numbers).toEqual([])
  })

  it('places a find on its cell, and ear answers under their degree or interval', () => {
    expect(cellOf(attempt('notes-find', { item: 'C on string 5' }))).toBe('5:3')
    for (const note of ['Bb', 'A#'])
      expect(cellOf(attempt('notes-find', { item: `${note} on string 5` }))).toBe('5:1')
    expect(cellOf(attempt('notes-find', { item: 'C anywhere' }))).toBeNull()
    expect(cellOf(attempt('triads-find', { item: 'C on string 5' }))).toBeNull()
    expect(earLabel(attempt('review-degree-name', { item: 'b3 in C' }))).toEqual({
      set: 'degrees',
      label: 'b3',
    })
    expect(earLabel(attempt('ear-interval-name', { item: 'P5 up' }))).toEqual({
      set: 'intervals',
      label: 'P5',
    })
    expect(earLabel(attempt('ear-degree-sing', { item: '5 in G' }))).toBeNull()
  })

  it('groups the timed reps by Monday week, as timingByWeek counts them', () => {
    const rep = attempt('rhythm-gap', { time: at('2026-12-15'), ms: 3 })
    const solo = attempt('solo-thirds', { time: at('2026-12-20'), ms: -8 })
    const weeks = timingAttempts([solo, attempt('notes-find', { ms: 900 }), rep], 2, '2026-12-20')
    expect(weeks).toEqual([
      { week: '2026-12-07', attempts: [] },
      { week: '2026-12-14', attempts: [rep, solo] },
    ])
  })
})

describe('heatSummary', () => {
  it('counts the positions tried and known (4 of 5 right or better, twice at least), and strings fully known', () => {
    const cell = (right: number, tries: number, medianMs?: number) => ({
      right,
      tries,
      ...(medianMs !== undefined && { medianMs }),
    })
    const heat = new Map([
      ...Array.from({ length: 12 }, (_, f) => [`6:${f}`, cell(2, 2, 2000)] as const),
      ['5:3', cell(4, 5, 3000)],
      ['5:5', cell(1, 1, 1000)],
      ['1:2', cell(0, 2)],
    ])
    expect(heatSummary(heat)).toEqual({ tried: 15, known: 13, medianMs: 2000, strings: 1 })
    expect(heatSummary(new Map())).toEqual({ tried: 0, known: 0, medianMs: null, strings: 0 })
  })
})

describe('histogram', () => {
  it('bins offsets by 10 ms out to ±60, early to late, ±30 itself inside the on-time zone', () => {
    // Bins: < −60, then −60…−50 up to −10…0, then 0…10 up to 50…60, then > 60.
    expect(histogram([0, 5, 10, 10.5, 30, -30, -31, 60, 61, -200])).toEqual([
      1, 0, 0, 1, 1, 0, 0, 3, 1, 1, 0, 0, 1, 1,
    ])
    expect(histogram([])).toHaveLength(14)
  })
})

describe('beforeAfter', () => {
  it("pairs each drill's first and latest take, the drill played last first", () => {
    const take = (exercise: string, time: number) => ({ exercise, time })
    const [a1, a2, a3, b1, c1] = [
      take('solo-thirds', 1),
      take('solo-thirds', 5),
      take('solo-thirds', 3),
      take('create', 9),
      take('capstone-3', 4),
    ]
    expect(beforeAfter([a2, b1, a1, c1, a3])).toEqual([
      { exercise: 'create', first: b1, latest: null },
      { exercise: 'solo-thirds', first: a1, latest: a2 },
      { exercise: 'capstone-3', first: c1, latest: null },
    ])
  })
})
