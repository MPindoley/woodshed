import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { LICKS } from '../theory/lick-catalog'
import type { Lick } from '../theory/licks'
import { addDays } from './calendar'
import { checkExercise, LEVEL_UNITS, lessonExercise, type UnitId } from './course'
import { levelLicks, levelOf, LEVELS, type LevelId } from './curriculum'
import { todayRoutine, withoutMic, yesterdayDrill, type Length } from './routine'
import { lickExercise } from './vocab'

const minutes = (length: Length) =>
  todayRoutine('2026-12-10', length, {}, { level: 3 }).blocks.map((b) => [b.id, b.minutes])
const at = (exercise: string, result: Attempt['result'], ms?: number): Attempt => ({
  exercise,
  item: '',
  time: 0,
  result,
  source: 'self',
  ...(ms !== undefined && { ms }),
})

/** Every unit of a level's course passed, long ago. */
const finished = (level: LevelId) =>
  LEVEL_UNITS(level).flatMap((u) => [at(lessonExercise(u.id), 'pass'), at(checkExercise(u.id), 'pass')])
const solo = (r: ReturnType<typeof todayRoutine>) => r.blocks.find((b) => b.id === 'solo')!.goal

describe('todayRoutine', () => {
  it('scales the blocks to 20, 40 or 60 minutes', () => {
    expect(minutes(20)).toEqual([
      ['tune', 1],
      ['groove', 4],
      ['review', 3],
      ['ear', 4],
      ['solo', 6],
      ['reflect', 2],
    ])
    expect(minutes(40)).toEqual([
      ['tune', 1],
      ['groove', 4],
      ['review', 3],
      ['climb', 4],
      ['ear', 7],
      ['vocab', 6],
      ['solo', 10],
      ['create', 3],
      ['reflect', 2],
    ])
    for (const length of [20, 40, 60] as const)
      expect(
        todayRoutine('2026-12-10', length, {}, { level: 3 }).blocks.reduce((t, b) => t + b.minutes, 0),
      ).toBe(length)
  })

  it('keeps one key all week and moves around the circle of fifths on Monday', () => {
    for (let d = 0; d < 7; d++) expect(todayRoutine(addDays('2026-12-07', d), 20).key).toBe('C')
    expect(todayRoutine('2026-12-14', 20).key).toBe('G')
    expect(todayRoutine('2026-12-06', 20).key).toBe('F')
    expect(todayRoutine(addDays('2026-12-07', 7 * 12), 20).key).toBe('C')
    expect(todayRoutine(addDays('2026-12-07', 7 * 6), 20).key).toBe('F#')
  })

  it('changes the climb’s string set and its inversion every day: all twelve in twelve days', () => {
    const days = Array.from({ length: 13 }, (_, d) =>
      todayRoutine(addDays('2026-12-07', d), 40, {}, { level: 3 }),
    )
    expect(days.slice(0, 5).map((r) => r.set)).toEqual(['3-2-1', '4-3-2', '5-4-3', '6-5-4', '3-2-1'])
    expect(days.slice(0, 5).map((r) => r.inversion)).toEqual([0, 1, 2, 0, 1])
    expect(new Set(days.slice(0, 12).map((r) => `${r.set} ${r.inversion}`)).size).toBe(12)
    const goal = (d: number) => days[d]!.blocks.find((b) => b.id === 'climb')!.goal
    expect(goal(3)).toBe('Climb C major triads on strings 6-5-4, root position')
    expect(goal(4)).toBe('Climb C major triads on strings 3-2-1, 1st inversion')
  })

  it('steps the solo card every day, and the chart once the cards have gone round', () => {
    const days = [0, 1, 2, 3].map((d) => todayRoutine(addDays('2026-12-07', d), 20).solo)
    expect(days.map((s) => s.chart)).toEqual([
      'Three chords: 1 4 5 1',
      'Three chords: 1 4 5 1',
      'Pop: 1 5 6- 4',
      'Pop: 1 5 6- 4',
    ])
    expect(days.map((s) => s.card)).toEqual(['thirds', 'three', 'thirds', 'three'])
    const goal = (level: LevelId, d: number) => {
      const r = todayRoutine(addDays('2026-12-07', d), 20, {}, { level, attempts: finished(level) })
      expect(solo(r)).toBe(r.goal)
      return r.goal
    }
    expect(goal(1, 0)).toBe('Chord tones, 3rd on beat 1, over 1 4 5 1 in C.')
    expect(goal(2, 7)).toBe('Space, over a slow 12-bar blues in E.')
    expect(goal(6, 0)).toBe('Motif, over borrowed 4- in C.')
    expect(goal(8, 0)).toBe('Motif, over your Harmony Lab chart in C.')
  })

  it('alternates the groove drill and rotates the ear drill by day', () => {
    const days = [0, 1, 2, 3].map((d) => todayRoutine(addDays('2026-12-07', d), 20))
    expect(days.map((r) => r.groove)).toEqual(['motion', 'gap', 'motion', 'gap'])
    expect(days.map((r) => r.ear)).toEqual(['degrees', 'intervals', 'sing', 'call'])
    expect(days.map((r) => r.blocks.find((b) => b.id === 'ear')!.title)).toEqual([
      'Drone degrees',
      'Intervals',
      'Sing to fret',
      'Call and response',
    ])
  })

  it('repeats yesterday’s ear drill only when it was under 80%, and never repeats one that passed', () => {
    const day = '2026-12-08' // rotation: gap, intervals
    expect(todayRoutine(day, 20, { ear: { drill: 'degrees', accuracy: 0.5 } }).ear).toBe('degrees')
    // A drill repeated yesterday (so the rotation would pick it again) moves on once it passes.
    expect(todayRoutine(day, 20, { ear: { drill: 'intervals', accuracy: 0.95 } }).ear).toBe('sing')
    // The groove drill alternates by day whatever yesterday was.
    expect(todayRoutine(day, 20, { ear: { drill: 'degrees', accuracy: 0.5 } }).groove).toBe('gap')
  })
})

describe('why an ear drill comes round again', () => {
  const again = (drill: 'intervals' | 'sing', accuracy: number, lean?: 'intervals') =>
    todayRoutine('2026-12-07', 20, { ear: { drill, accuracy } }, { lean }).again

  it('names the drill and yesterday’s score', () => {
    expect(again('intervals', 2 / 3)).toBe('Intervals again: 67% yesterday.')
    // Never rounded up to the 80% that would have moved it on.
    expect(again('sing', 0.798)).toBe('Sing to fret again: 79% yesterday.')
  })

  it('says nothing when the rotation or the week’s focus chose the drill', () => {
    expect(again('intervals', 0.9)).toBeUndefined()
    expect(again('sing', 0.5, 'intervals')).toBeUndefined()
    expect(again('intervals', 0.5, 'intervals')).toBeUndefined()
    expect(todayRoutine('2026-12-07', 20).again).toBeUndefined()
  })
})

describe('todayRoutine at a level', () => {
  it('follows level 1 by default', () => {
    const r = todayRoutine('2026-12-10', 40)
    expect(r).toMatchObject({
      level: 1,
      climb: 'triads',
      earSet: 'chordTones',
      decks: ['fret', 'triad', 'signature'],
    })
    expect(r.capstone).toBeUndefined()
  })

  it('takes the level’s keys, climb, ear set and decks', () => {
    const r = todayRoutine('2026-12-15', 40, {}, { level: 2, attempts: finished(2) })
    expect(r).toMatchObject({ level: 2, key: 'E', climb: 'boxes', earSet: 'blues' })
    expect(r.decks).toEqual(['fret', 'triad', 'signature', 'degree', 'lick'])
    expect(r.blocks.find((b) => b.id === 'climb')).toMatchObject({
      title: 'Minor pentatonic box',
      goal: 'Climb E minor pentatonic, box 4',
    })
    // A week in Db: its minor is written C#.
    const db = todayRoutine(addDays('2026-12-07', 7 * 7), 40, {}, { level: 6 })
    expect(db.key).toBe('Db')
    expect(db.blocks.find((b) => b.id === 'climb')!.goal).toBe('Climb C# minor pentatonic, box 5')
  })

  it('moves the pentatonic box on every day', () => {
    const boxes = [0, 1, 2, 3, 4, 5, -1].map((d) => todayRoutine(addDays('2026-12-07', d), 20).box)
    expect(boxes).toEqual([1, 2, 3, 4, 5, 1, 5])
  })

  it('plays the drill it leans toward every day, whatever yesterday was', () => {
    const days = [0, 1, 2, 3].map((d) => addDays('2026-12-07', d))
    expect(days.map((d) => todayRoutine(d, 20, {}, { lean: 'gap' }).groove)).toEqual([
      'gap',
      'gap',
      'gap',
      'gap',
    ])
    expect(days.map((d) => todayRoutine(d, 20, {}, { lean: 'gap' }).ear)).toEqual([
      'degrees',
      'intervals',
      'sing',
      'call',
    ])
    const history = { ear: { drill: 'degrees', accuracy: 0.5 } } as const
    expect(days.map((d) => todayRoutine(d, 20, history, { lean: 'sing' }).ear)).toEqual([
      'sing',
      'sing',
      'sing',
      'sing',
    ])
  })

  it('sets the capstone from Friday until it passes', () => {
    const opts = { level: 2, attempts: finished(2) } as const
    const passed = [...opts.attempts, at('capstone-3', 'pass')]
    expect(todayRoutine('2026-12-17', 20, {}, opts).capstone).toBeUndefined()
    expect(todayRoutine('2026-12-18', 20, {}, opts).capstone?.exercise).toBe('capstone-3')
    expect(todayRoutine('2026-12-18', 20, {}, { ...opts, attempts: passed }).capstone).toBeUndefined()
    expect(todayRoutine('2026-12-15', 20, {}, { ...opts, capstoneDay: 1 }).capstone?.title).toBe(
      'Slow blues in A, 3 choruses',
    )
    const today = { ...opts, levelSince: '2026-12-18' }
    expect(todayRoutine('2026-12-18', 20, {}, today).capstone).toBeUndefined()
  })
})

describe('todayRoutine with a course under way', () => {
  const on = (exercise: string, date: string, result: Attempt['result'] = 'pass'): Attempt => ({
    ...at(exercise, result),
    time: new Date(`${date}T12:00:00`).getTime(),
  })
  const learned = (id: UnitId, date = '2026-12-01') => on(lessonExercise(id), date)
  const passed = (...ids: UnitId[]) => ids.flatMap((id) => [learned(id), on(checkExercise(id), '2026-12-05')])
  const plan = (date: string, length: Length, attempts: Attempt[], level: LevelId = 1) =>
    todayRoutine(date, length, {}, { level, attempts })
  const table = (r: ReturnType<typeof todayRoutine>) =>
    Object.fromEntries(r.blocks.map((b) => [b.id, b.minutes]))
  const total = (r: ReturnType<typeof todayRoutine>) => r.blocks.reduce((t, b) => t + b.minutes, 0)

  it('opens with the lesson, then the units’ drills in their blocks', () => {
    const r = plan('2026-12-10', 20, [])
    expect(r.goal).toBe('New lesson: Every note.')
    expect(r.blocks.map((b) => [b.id, b.minutes, b.unit])).toEqual([
      ['tune', 1, undefined],
      ['lesson', 2, undefined],
      ['groove', 3, undefined], // 1.4's drill waits for its lesson
      ['unit', 4, '1.1'],
      ['review', 2, undefined],
      ['ear', 3, undefined],
      ['solo', 4, undefined],
      ['reflect', 1, undefined],
    ])
    expect(r.blocks[3]).toMatchObject({ title: 'Every note' })
    expect(plan('2026-12-10', 40, []).blocks.map((b) => b.id)).toEqual([
      'tune',
      'lesson',
      'groove',
      'unit',
      'review',
      'ear',
      'vocab',
      'solo',
      'create',
      'reflect',
    ])
  })

  it('gives a recall question a minute, and the rest of the lesson to the unit’s drill', () => {
    const both = [learned('1.1', '2026-12-09'), learned('1.4', '2026-12-08')]
    expect(table(plan('2026-12-10', 40, both))).toMatchObject({ lesson: 1, unit: 8 })
  })

  it('puts a check in its unit’s block, with the lesson’s time', () => {
    const r = plan('2026-12-10', 20, [learned('1.1'), learned('1.4', '2026-12-09')])
    expect(r.blocks.find((b) => b.id === 'unit')).toMatchObject({
      title: 'Check: Every note',
      check: true,
      unit: '1.1',
      minutes: 6,
    })
    expect(table(r)).not.toHaveProperty('lesson')
    expect(r.goal).toBe('Check: Every note. Find 20 notes, half of them sharps or flats.')
  })

  it('reads on alternate days with Create once a reading unit is under way, and in place of Ear at 20', () => {
    const reading = [...passed('1.1', '1.2', '1.3', '1.4'), learned('1.5', '2026-12-08')]
    const even = '2026-12-09'
    const odd = '2026-12-10'
    expect(table(plan(even, 40, reading))).toMatchObject({ read: 4 })
    expect(table(plan(even, 40, reading))).not.toHaveProperty('create')
    expect(table(plan(odd, 40, reading))).toMatchObject({ create: 4 })
    expect(table(plan(even, 20, reading))).toMatchObject({ read: 3 })
    expect(table(plan(even, 20, reading))).not.toHaveProperty('ear')
    expect(table(plan(odd, 20, reading))).toMatchObject({ ear: 3 })
    // Its check has its day whatever the turn.
    const due = [...passed('1.1', '1.2', '1.3', '1.4'), learned('1.5', '2026-12-01')]
    expect(plan('2026-12-12', 40, due).blocks.find((b) => b.check)).toMatchObject({ id: 'read', unit: '1.5' })
    // Learned, it stays: the block goes on with new lines while other units run.
    const after = [...reading, ...passed('1.5')]
    expect(plan(even, 60, after).blocks.find((b) => b.id === 'read')).toMatchObject({
      title: 'Reading',
      unit: '1.5',
    })
  })

  it('reads what the latest reading lesson taught, at level 2 too', () => {
    const read = (attempts: Attempt[]) =>
      plan('2026-12-10', 60, attempts, 2).blocks.find((b) => b.id === 'read')?.unit
    expect(read([])).toBeUndefined()
    expect(read([learned('1.5')])).toBe('1.5')
    expect(read([learned('1.5'), on(lessonExercise('2.7'), '2026-12-09', 'unsure')])).toBe('1.5')
    expect(read([learned('1.5'), learned('2.7')])).toBe('2.7')
  })

  it('leaves out a solo card until the unit that teaches it', () => {
    const cards = (attempts: Attempt[]) =>
      Array.from(
        { length: 12 },
        (_, d) => todayRoutine(addDays('2026-12-07', d), 20, {}, { level: 2, attempts }).solo.card,
      )
    expect(new Set(cards([]))).toEqual(new Set(['bends', 'space', 'string', 'three']))
    expect(new Set(cards([learned('2.3')]))).toEqual(new Set(['bends', 'space', 'string', 'three', 'mix']))
  })

  it('gives the ear check, the longest, Review’s minutes too at 20', () => {
    const r = plan('2026-12-15', 20, [...passed('1.1', '1.4'), learned('1.2', '2026-12-14'), learned('1.6')])
    expect(r.blocks.find((b) => b.check)).toMatchObject({ id: 'ear', unit: '1.6', minutes: 7 })
    expect(table(r)).not.toHaveProperty('review')
    expect(total(r)).toBe(20)
  })

  it('steps its rotations by the days played, so a player who skips days misses no drill', () => {
    const reading = [...passed('1.1', '1.2', '1.3', '1.4'), learned('1.5', '2026-12-10')]
    const every2nd = Array.from({ length: 4 }, (_, turn) =>
      todayRoutine(addDays('2026-12-10', 2 * turn), 20, {}, { attempts: reading, turn }),
    )
    expect(every2nd.map((r) => r.blocks.some((b) => b.id === 'read'))).toEqual([
      ...[true, false, true, false],
    ])
    expect(new Set(every2nd.map((r) => r.set)).size).toBe(4)
    expect(new Set(every2nd.map((r) => r.groove)).size).toBe(2)
  })

  it('keeps the level’s own climb when no neck unit is open', () => {
    const r = plan('2026-12-10', 40, passed('1.1', '1.2', '1.3'))
    expect(r.blocks.map((b) => b.id)).toContain('climb')
    expect(r.blocks.map((b) => b.id)).not.toContain('unit')
  })

  it('fills the length whatever is up, with no block twice', () => {
    const some = passed('1.1', '1.2', '1.3', '1.4')
    const states = [[], [learned('1.1')], passed('1.1', '1.4'), some, [...some, learned('1.5')]]
    for (const length of [20, 40, 60] as const)
      for (const attempts of states)
        for (const date of ['2026-12-10', '2026-12-11']) {
          const r = plan(date, length, attempts)
          expect(total(r), `${length} ${date} ${attempts.length}`).toBe(length)
          expect(new Set(r.blocks.map((b) => b.id)).size).toBe(r.blocks.length)
        }
  })

  it('holds the capstone until the units are passed or set aside', () => {
    const friday = '2026-12-18'
    expect(plan(friday, 20, passed('1.1')).capstone).toBeUndefined()
    const most = finished(1).filter((a) => !a.exercise.endsWith('1.6'))
    expect(todayRoutine(friday, 20, {}, { attempts: most, later: ['1.6'] }).capstone?.id).toBe(2)
  })

  it('goes back to the level’s plain routine once every unit is passed', () => {
    const r = plan('2026-12-10', 20, finished(1))
    expect(r.course).toBeUndefined()
    expect(table(r)).toEqual({ tune: 1, groove: 4, review: 3, ear: 4, solo: 6, reflect: 2 })
  })

  it('swaps no drill of a unit when the mic is off', () => {
    const r = plan('2026-12-09', 20, [...passed('1.1', '1.2', '1.4', '1.5'), learned('1.6', '2026-12-08')]) // 1.6 is the ear unit; the rotation says Sing to fret
    expect(r.ear).toBe('sing')
    expect(withoutMic(r).blocks.find((b) => b.id === 'ear')).toMatchObject({ unit: '1.6' })
  })
})

describe('the lick of the day', () => {
  const day = '2026-12-10'
  const [first, second] = levelLicks(1, LICKS)
  const learn = (id: string) => ['slow', 'positions', 'keys'].map((s) => at(`lick-${id}-${s}`, 'pass'))
  const block = (r: ReturnType<typeof todayRoutine>, id: string) => r.blocks.find((b) => b.id === id)!

  it('makes the Vocabulary block the level’s first lick at its next step, and names it in Solo and Create', () => {
    const r = todayRoutine(day, 40)
    expect(r.lick).toEqual({ lick: first, step: 'slow' })
    expect(block(r, 'vocab')).toMatchObject({
      title: 'Lick of the day',
      goal: `Technique first, then “${first!.title}” at half speed, note for note.`,
    })
    // Three notes only leaves the lick no room: it stays in its own block and in Create.
    expect(solo(r)).toBe('Three notes only, over 1 5 6- 4 in C.')
    expect(r.solo.lick).toBeUndefined()
    expect(block(r, 'create').goal).toBe(`Record a variation of “${first!.title}” over the chord it fits.`)
  })

  it('moves on a step as each passes, and to the next lick once steps 1–3 have', () => {
    const slow = [at(lickExercise(first!.id, 'slow'), 'pass')]
    const r = todayRoutine(day, 40, {}, { attempts: slow })
    expect(r.lick?.step).toBe('positions')
    expect(block(r, 'vocab').goal).toBe(`Technique first, then “${first!.title}” in three positions.`)
    const keys = [at(lickExercise(first!.id, 'positions'), 'pass'), ...slow]
    expect(todayRoutine(day, 60, {}, { attempts: keys }).lick?.step).toBe('keys')
    expect(todayRoutine(day, 40, {}, { attempts: learn(first!.id) }).lick).toEqual({
      lick: second,
      step: 'slow',
    })
  })

  it('leaves 20-minute days as they were (no Vocabulary block)', () => {
    const r = todayRoutine(day, 20)
    expect(r.lick).toBeUndefined()
    expect(solo(r)).toBe('Three notes only, over 1 5 6- 4 in C.')
  })

  it('works the lick into the solo only when the card leaves room and the chart has its chord', () => {
    const at = (level: LevelId, d: number, chart?: string) =>
      todayRoutine(addDays('2026-12-07', d), 40, {}, { level, chart })
    const blues = at(2, 1) // Space, and a lick that fits 17
    expect(blues.solo).toEqual({ card: 'space', chart: '12-bar blues', lick: first })
    expect(solo(blues)).toBe(`Space, over a 12-bar blues in A, and work in “${first!.title}”.`)
    expect(at(2, 2).solo).toEqual({ card: 'string', chart: '12-bar blues' })
    // Enclosures over 1 5 6- 4: the chart has no 17, so there is no lick line.
    expect(at(3, 2).solo).toEqual({ card: 'enclose', chart: 'Pop: 1 5 6- 4' })
    // Level 8 plays the Harmony Lab chart: the lick joins when that chart has its chord, or reads at all.
    const soul = at(8, 0, '1 5 6- 4').lick!.lick
    expect(soul.fits).toBe('1-9')
    expect(at(8, 0, '1-7 4').solo).toEqual({ card: 'motif', chart: 'own', lick: soul })
    for (const chart of ['1 5 6- 4', '1 (', undefined])
      expect(at(8, 0, chart).solo).toEqual({ card: 'motif', chart: 'own' })
  })

  it('meets every card with every chart, and works a lick in regularly from level 2 on', () => {
    for (const { id: level } of LEVELS) {
      // With the units learned that teach two of level 2's cards.
      const attempts: Attempt[] = finished(level)
      const met = new Set<string>()
      let used = 0
      for (let d = 0; d < 84; d++) {
        const r = todayRoutine(addDays('2026-12-07', d), 40, {}, { level, attempts, chart: '1 5 6- 4' })
        const l = r.lick!
        attempts.push(at(lickExercise(l.lick.id, l.step), 'pass')) // a step a day
        met.add(`${r.solo.card} ${r.solo.chart}`)
        if (!r.solo.lick) continue
        used++
        expect(r.solo.lick).toBe(l.lick)
        expect(solo(r)).toContain(l.lick.title)
      }
      const { cards, charts } = levelOf(level)
      for (const c of cards) for (const chart of charts) expect(met).toContain(`${c} ${chart}`)
      // Both of level 1's cards restrict the notes, so its licks stay in their own block. The rest: at least weekly.
      if (level === 1) expect(used).toBe(0)
      else expect(used).toBeGreaterThanOrEqual(12)
    }
  })

  it('draws Matt’s own licks at levels 7 and 8 only, ahead of the catalog’s', () => {
    const own: Lick = { ...first!, id: 'own-1', title: 'Mine', own: true, level: 8 }
    for (const level of [7, 8] as const)
      expect(todayRoutine(day, 40, {}, { level, own: [own] }).lick?.lick.id).toBe('own-1')
    expect(todayRoutine(day, 40, {}, { level: 6, own: [own] }).lick?.lick.id).not.toBe('own-1')
  })

  it('lists every lick learned, own ones included, for the review’s lick deck', () => {
    const own: Lick = { ...first!, id: 'own-1', own: true }
    const attempts = [...learn(second!.id), ...learn('own-1'), ...learn('gone')]
    const r = todayRoutine(day, 20, {}, { level: 2, attempts, own: [own] })
    expect(r.learned.map((l) => l.id)).toEqual([second!.id, 'own-1'])
    expect(todayRoutine(day, 20).learned).toEqual([])
  })
})

describe('withoutMic', () => {
  const ear = (r: ReturnType<typeof todayRoutine>) => r.blocks.find((b) => b.id === 'ear')!

  it('gives a day whose ear drill needs the mic one Matt can grade himself, titled as such', () => {
    const sing = todayRoutine('2026-12-10', 20, {}, { lean: 'sing' })
    const call = todayRoutine('2026-12-10', 20, {}, { lean: 'call' })
    const degrees = todayRoutine('2026-12-10', 20, {}, { lean: 'degrees' })
    const intervals = todayRoutine('2026-12-10', 20, {}, { lean: 'intervals' })
    expect(ear(sing).title).toBe('Sing to fret')
    expect(withoutMic(sing)).toEqual(degrees)
    expect(withoutMic(call)).toEqual(intervals)
  })

  it('leaves the drills that need no mic alone', () => {
    for (const lean of ['degrees', 'intervals'] as const) {
      const r = todayRoutine('2026-12-10', 20, {}, { lean })
      expect(withoutMic(r)).toEqual(r)
    }
  })
})

describe('yesterdayDrill', () => {
  it('finds the ear drill played most and its accuracy', () => {
    const attempts = [
      at('ear-degree-name', 'pass'),
      at('ear-degree-sing', 'miss'),
      at('ear-degree-play', 'pass'),
      at('ear-interval-name', 'pass'),
      at('notes-find', 'miss'),
    ]
    expect(yesterdayDrill(attempts)).toEqual({ drill: 'degrees', accuracy: 2 / 3 })
    expect(yesterdayDrill([at('rhythm-gap', 'miss')])).toBeUndefined()
  })

  it('never counts an unsure answer as failing, timed or not', () => {
    const unsure = [at('ear-call-play', 'unsure', 41), at('ear-call-sing', 'unsure')]
    expect(yesterdayDrill(unsure)).toEqual({ drill: 'call', accuracy: 1 })
    expect(yesterdayDrill([...unsure, at('ear-call-play', 'pass', 4)])).toEqual({
      drill: 'call',
      accuracy: 1,
    })
  })
})
