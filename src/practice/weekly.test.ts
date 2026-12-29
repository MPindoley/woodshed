import { describe, expect, it } from 'vitest'
import { addDays } from './calendar'
import { at, attempt, attempts, seededPractice, session } from './progress.fixture'
import { weekReview } from './weekly'

const MONDAY = '2026-12-14'
const LAST = '2026-12-07'

const rep = (exercise: string, date: string, bpm: number) =>
  attempt(exercise, { time: at(date), bpm, source: 'mic', ms: 4 })

describe('weekReview', () => {
  it('counts the days played and the minutes, Monday to Sunday', () => {
    const r = weekReview(
      [
        attempt('notes-find', { time: at('2026-12-15') }),
        attempt('notes-find', { time: at('2026-12-13') }),
        attempt('notes-find', { time: at('2026-12-21') }),
      ],
      [
        session('2026-12-14', { tune: 1, groove: 4, ear: 4, solo: 6.5, reflect: 2 }),
        session('2026-12-16', {}),
        session('2026-12-20', { groove: 4 }),
        session('2026-12-21', { groove: 4 }),
      ],
      MONDAY,
    )
    expect(r).toMatchObject({ days: 3, minutes: 22 })
  })

  it('names what improved: accuracy up 10 points or a better clean tempo, at most 3', () => {
    const r = weekReview(
      [
        ...attempts('ear-degree-name', LAST, 10, 5),
        ...attempts('ear-degree-name', MONDAY, 10, 8),
        rep('rhythm-motion', '2026-12-08', 76),
        rep('rhythm-motion', '2026-12-15', 84),
        // Up 5 points only.
        ...attempts('ear-interval-name', LAST, 20, 10),
        ...attempts('ear-interval-name', MONDAY, 20, 11),
      ],
      [],
      MONDAY,
    )
    expect(r.improved).toEqual([
      { exercise: 'ear-degree', text: 'Drone degrees: 50% → 80%' },
      { exercise: 'rhythm-motion', text: 'Constant motion: 76 → 84 bpm' },
    ])
    const many = ['triads-climb', 'triads-find', 'review-formula', 'notes-find'].flatMap((e, i) => [
      ...attempts(e, LAST, 10, 2),
      ...attempts(e, MONDAY, 10, 4 + i),
    ])
    expect(weekReview(many, [], MONDAY).improved.map((l) => l.exercise)).toEqual([
      'notes-find',
      'review-formula',
      'triads-find',
    ])
  })

  it('follows each song he comps on its own, by its title', () => {
    const item = 'Rain, the whole song, at 72 bpm'
    const r = weekReview(
      [
        rep('comp-song-a', '2026-12-08', 60),
        { ...rep('comp-song-a', '2026-12-15', 72), item },
        ...attempts('comp-song-b', '2026-12-16', 10, 2, { item: 'Snow, bars 1–4, at 60 bpm' }),
      ],
      [],
      MONDAY,
    )
    expect(r.improved).toEqual([{ exercise: 'comp-song-a', text: 'Comping: Rain: 60 → 72 bpm' }])
    expect(r.suggested).toEqual({ text: 'Comping: Snow' })
  })

  it('names what is stuck: under 80% over 10 or more tries, or the same clean tempo two weeks running', () => {
    const r = weekReview(
      [
        ...attempts('ear-interval-name', MONDAY, 14, 8, { item: 'm3 up' }),
        ...attempts('triads-climb', MONDAY, 9, 0),
        rep('rhythm-gap', '2026-12-08', 72),
        rep('rhythm-gap', '2026-12-16', 72),
        // At the target: done, not stuck.
        rep('rhythm-motion', '2026-12-08', 100),
        rep('rhythm-motion', '2026-12-16', 100),
      ],
      [],
      MONDAY,
    )
    expect(r.stuck).toEqual([
      { exercise: 'ear-interval', text: 'Intervals: 57% over 14 tries' },
      { exercise: 'rhythm-gap', text: 'Gap click: holding at 72 bpm for 2 weeks' },
    ])
    expect(r.suggested).toEqual({ text: 'Intervals m3 by ear', lean: 'intervals' })
  })

  it('suggests the weakest items of the most stuck drill, and the drill Today can lean toward', () => {
    const degree = (d: string, result: 'pass' | 'miss', i: number) =>
      attempt('ear-degree-name', { item: `${d} in G`, time: at(MONDAY, i), result })
    const named = [
      ...['miss', 'miss', 'miss'].map((r, i) => degree('b3', r as 'miss', i)),
      ...['pass', 'miss', 'miss'].map((r, i) => degree('6', r as 'pass', 3 + i)),
      ...[0, 1, 2, 3].map((i) => degree('5', 'pass', 6 + i)),
      ...attempts('solo-guide', MONDAY, 10, 6),
    ]
    const r = weekReview(named, [], MONDAY)
    expect(r.stuck.map((l) => l.exercise)).toEqual(['ear-degree', 'solo-guide'])
    expect(r.suggested).toEqual({ text: 'Degrees b3 and 6 by ear', lean: 'degrees' })
    // One place on the neck under both its names: 4 right of 8, not 0 of 4 as Bb.
    const found = (note: string, pass: number) =>
      attempts('notes-find', MONDAY, 4, pass, { item: `${note} on string 5` })
    expect(
      weekReview([...found('Bb', 0), ...found('A#', 4), ...found('D', 1)], [], MONDAY).suggested,
    ).toEqual({ text: 'Find D on string 5 and A# on string 5' })
    // No rotating drill to lean on: the text alone.
    expect(weekReview(attempts('solo-guide', MONDAY, 10, 6), [], MONDAY).suggested).toEqual({
      text: 'Solo: Guide tones',
    })
    expect(
      weekReview([rep('rhythm-gap', LAST, 72), rep('rhythm-gap', MONDAY, 72)], [], MONDAY).suggested,
    ).toEqual({ text: 'Gap click: clean reps at 72 bpm', lean: 'gap' })
    expect(weekReview(attempts('ear-call', MONDAY, 10, 6), [], MONDAY).suggested).toEqual({
      text: 'Call and response',
      lean: 'call',
    })
  })

  it('leaves unsure answers out, keeps an improving drill off the stuck list, and suggests nothing when nothing is stuck', () => {
    const r = weekReview(
      [
        ...attempts('ear-sing-play', MONDAY, 12, 0, { result: 'unsure', source: 'mic' }),
        ...attempts('triads-find', LAST, 10, 3),
        ...attempts('triads-find', MONDAY, 10, 6),
      ],
      [],
      MONDAY,
    )
    expect(r.improved.map((l) => l.exercise)).toEqual(['triads-find'])
    expect(r.stuck).toEqual([])
    expect(r.suggested).toBeNull()
  })

  it('reviews technique drills and licks by name', () => {
    const r = weekReview(
      [
        ...attempts('tech-bend', MONDAY, 10, 5),
        rep('lick-flat-seven-bend-burst', '2026-12-08', 60),
        rep('lick-flat-seven-bend-burst', '2026-12-15', 68),
      ],
      [],
      MONDAY,
    )
    expect(r.stuck).toEqual([{ exercise: 'tech-bend', text: 'Technique: Bends: 50% over 10 tries' }])
    expect(r.improved).toEqual([
      { exercise: 'lick-flat-seven-bend-', text: 'Lick: Bend the flat 7 up to the root: 60 → 68 bpm' },
    ])
  })

  it('names the units passed first, reviews the course’s drills, and leaves lesson questions and checks out', () => {
    const r = weekReview(
      [
        ...attempts('unit-1.3', LAST, 5, 1),
        ...attempts('unit-1.3', MONDAY, 5, 4),
        attempt('check-1.1', { time: at(MONDAY), result: 'miss' }),
        attempt('check-1.1', { time: at('2026-12-15') }),
        attempt('check-1.4', { time: at('2026-12-08') }), // passed the week before
        ...attempts('ear-quality-name', MONDAY, 10, 6),
        ...attempts('review-signature', MONDAY, 10, 5),
        ...attempts('lesson-1.4', MONDAY, 12, 0),
        ...attempts('check-1.5', MONDAY, 12, 0),
      ],
      [],
      MONDAY,
    )
    expect(r.improved).toEqual([
      { exercise: 'check-1.1', text: 'Passed: Every note' },
      { exercise: 'unit-1.3', text: 'The major scale and its keys: 20% → 80%' },
    ])
    expect(r.stuck).toEqual([
      { exercise: 'review-signature', text: 'Key signatures: 50% over 10 tries' },
      { exercise: 'ear-quality', text: 'Triad qualities: 60% over 10 tries' },
    ])
  })

  it('reads plainly for every week of a realistic history', () => {
    const { attempts, sessions } = seededPractice('2026-12-20', 6)
    for (let w = 0; w < 6; w++) {
      const r = weekReview(attempts, sessions, addDays('2026-11-09', 7 * w))
      expect(r.days).toBeGreaterThan(0)
      expect(r.improved.length + r.stuck.length).toBeLessThanOrEqual(6)
      const text = [...r.improved, ...r.stuck].map((l) => l.text).join(' ') + (r.suggested?.text ?? '')
      expect(text).not.toMatch(/fail|missed|streak|bad|poor/i)
    }
  })
})
