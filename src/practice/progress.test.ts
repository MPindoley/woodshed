import { describe, expect, it } from 'vitest'
import { AREAS, earAccuracy, fretHeat, mastery, minutesByArea, tempoHistory, timingByWeek } from './progress'
import { at, attempt, attempts, seededPractice, session } from './progress.fixture'

const NOW = at('2026-12-20', 600)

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
    expect(Object.values(mastery([], NOW))).toEqual(Array(7).fill(null))
  })

  it('scores notes by finds and their speed: under 2 s is full marks', () => {
    const find = (ms: number | undefined, result: 'pass' | 'miss' = 'pass') =>
      attempt('notes-find', { item: 'C on string 5', result, ...(ms !== undefined && { ms }) })
    expect(mastery([find(1500), find(1900)], NOW).notes).toBe(100)
    expect(mastery([find(4000)], NOW).notes).toBe(50)
    expect(mastery([find(1000), find(undefined, 'miss')], NOW).notes).toBe(50)
    // A pass with no time (graded by hand) earns half: the speed is unknown.
    expect(mastery([find(undefined)], NOW).notes).toBe(50)
  })

  it('looks only at the recent tries, and none after now', () => {
    const old = attempts('notes-find', '2026-11-01', 40, 0)
    const lately = attempts('notes-find', '2026-12-18', 40, 40, { ms: 1000 })
    expect(mastery([...old, ...lately], NOW).notes).toBe(100)
    expect(mastery(attempts('notes-find', '2026-12-21', 5, 5, { ms: 1000 }), NOW).notes).toBeNull()
  })

  it('scores triads by accuracy and tempo toward 80 bpm, the stage 2 capstone counting at its tempo', () => {
    expect(mastery(attempts('triads-climb', '2026-12-18', 4, 4, { bpm: 80 }), NOW).triads).toBe(100)
    expect(mastery(attempts('triads-find', '2026-12-18', 4, 2, { bpm: 80 }), NOW).triads).toBe(50)
    expect(mastery(attempts('triads-progression', '2026-12-18', 2, 2, { bpm: 40 }), NOW).triads).toBe(50)
    expect(mastery(attempts('triads-climb', '2026-12-18', 4, 4), NOW).triads).toBe(50)
    expect(mastery([attempt('capstone-2')], NOW).triads).toBe(100)
  })

  it('scores the ear by naming degrees against 90%, steps other than naming aside', () => {
    const named = [
      ...attempts('ear-degree-name', '2026-12-18', 10, 9),
      ...attempts('ear-degree-sing', '2026-12-18', 10, 0),
    ]
    expect(mastery(named, NOW).ear).toBe(100)
    expect(mastery(attempts('review-degree-name', '2026-12-18', 20, 9), NOW).ear).toBe(50)
  })

  it('scores audiation by the chance of a sung answer within 3 tries', () => {
    // Half right: 1 − 0.5³ = 87.5% within 3 tries, of the 90% aimed for.
    expect(mastery(attempts('ear-degree-sing', '2026-12-18', 10, 5), NOW).audiation).toBe(97)
    expect(mastery(attempts('ear-interval-sing', '2026-12-18', 10, 0), NOW).audiation).toBe(0)
    // Sing to fret saves an unconfirmed answer as unsure: never a miss, so it says nothing.
    const sung = [
      attempt('ear-sing-play', { result: 'unsure', source: 'mic' }),
      ...attempts('ear-call-sing', '2026-12-18', 2, 2),
    ]
    expect(mastery(sung, NOW).audiation).toBe(100)
    expect(mastery([attempt('ear-sing-play', { result: 'unsure', source: 'mic' })], NOW).audiation).toBeNull()
  })

  it('scores soloing and numbers by takes and progressions passing, against 90%', () => {
    expect(mastery(attempts('solo-thirds', '2026-12-18', 10, 9), NOW).soloing).toBe(100)
    expect(mastery(attempts('solo-guide', '2026-12-18', 10, 0), NOW).soloing).toBe(0)
    const heard = [
      ...attempts('ear-progression', '2026-12-18', 4, 2),
      ...attempts('review-progression', '2026-12-18', 5, 2),
    ]
    expect(mastery(heard, NOW).numbers).toBe(49)
  })

  it('scores groove by clean reps at the ladder targets, an untimed rep saying nothing', () => {
    const rep = (exercise: string, bpm: number, result: 'pass' | 'unsure', timed = true) =>
      attempt(exercise, { bpm, result, source: 'mic', ...(timed && { ms: 5 }) })
    expect(mastery([rep('rhythm-motion', 100, 'pass'), rep('rhythm-gap', 90, 'pass')], NOW).groove).toBe(100)
    expect(mastery([rep('rhythm-gap', 45, 'pass')], NOW).groove).toBe(50)
    expect(
      mastery([rep('rhythm-motion', 100, 'pass'), rep('rhythm-motion', 100, 'unsure')], NOW).groove,
    ).toBe(50)
    expect(mastery([rep('rhythm-motion', 60, 'unsure', false)], NOW).groove).toBeNull()
  })

  it('gives every area a score from a realistic history', () => {
    const { attempts } = seededPractice()
    const m = mastery(attempts, NOW)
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
})

describe('earAccuracy', () => {
  it('tallies naming by degree in chromatic order and by interval in size order', () => {
    const named = [
      attempt('ear-degree-name', { item: '5 in G' }),
      attempt('review-degree-name', { item: 'b3 in C', result: 'miss' }),
      attempt('ear-degree-name', { item: 'b3 in D' }),
      attempt('ear-degree-sing', { item: '1 in D' }),
      attempt('ear-interval-name', { item: 'P5 up' }),
      attempt('ear-interval-name', { item: 'm3 together', result: 'miss' }),
    ]
    expect(earAccuracy(named)).toEqual({
      degrees: [
        { label: 'b3', right: 1, tries: 2 },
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
      attempt('rhythm-gap', { time: at('2026-12-15') }), // uncalibrated: no offset
    ]
    expect(timingByWeek(timed, 3, '2026-12-20')).toEqual([
      { week: '2026-11-30', ms: [] },
      { week: '2026-12-07', ms: [-12] },
      { week: '2026-12-14', ms: [3, 8] },
    ])
  })
})

describe('minutesByArea', () => {
  it('adds up the blocks played, by area', () => {
    const m = minutesByArea([
      session('2026-12-14', { tune: 1, groove: 4, review: 3, climb: 4, ear: 4, solo: 6, reflect: 2 }),
      session('2026-12-15', { notes: 2, box: 2, vocab: 1, groove: 2.5 }),
    ])
    expect(m).toEqual({
      notes: 2,
      triads: 6,
      ear: 4,
      audiation: 1,
      soloing: 6,
      numbers: 0,
      groove: 6.5,
      other: 6,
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
})
