import { describe, expect, it } from 'vitest'
import type { TakeRecording } from '../../data/db'
import type { UnitId } from '../../practice/course'
import { at, attempt, attempts, session } from '../../practice/progress.fixture'
import { drillLine, journalWeeks, listenPlan, sessionBlocks, takesByDrill } from './journal'

const take = (exercise: string, date: string, over: Partial<TakeRecording> = {}): TakeRecording => ({
  exercise,
  time: at(date),
  starred: false,
  summary: '',
  ...over,
})

describe('drillLine', () => {
  it('counts right of tried', () => {
    expect(drillLine('review-formula', attempts('review-formula', '2026-12-14', 4, 3))).toBe(
      'Chord formulas: 3 of 4 right',
    )
  })
  it('calls groove reps clean, unsure untimed ones not sure, and gives the tempo', () => {
    const reps = [
      attempt('rhythm-gap', { bpm: 64, ms: 4 }),
      attempt('rhythm-gap', { bpm: 64, result: 'unsure', ms: 20 }),
      attempt('rhythm-gap', { bpm: 68, result: 'unsure' }),
    ]
    expect(drillLine('rhythm-gap', reps)).toBe('Gap click: 1 of 2 clean, 1 not sure · 64–68 bpm')
    expect(drillLine('rhythm-gap', [reps[2]!])).toBe('Gap click: 1 not sure · 68 bpm')
  })
  it('gives the median time of the timed finds', () => {
    const finds = [
      attempt('notes-find', { ms: 2000 }),
      attempt('notes-find', { ms: 3000 }),
      attempt('notes-find', { result: 'miss' }),
    ]
    expect(drillLine('notes-find', finds)).toBe('Find the note: 2 of 3 right · median 2.5 s')
  })
  it('says how a lesson’s question and a check went, never as a score', () => {
    expect(drillLine('lesson-1.1', [attempt('lesson-1.1')])).toBe('Lesson: Every note: knew it')
    expect(drillLine('lesson-1.1', [attempt('lesson-1.1', { result: 'miss' })])).toBe(
      'Lesson: Every note: not yet',
    )
    expect(drillLine('check-1.4', [attempt('check-1.4', { bpm: 80 })])).toBe('Check: Time: passed')
    expect(drillLine('check-1.4', [attempt('check-1.4', { result: 'miss' })])).toBe('Check: Time: not yet')
    expect(drillLine('unit-1.4', attempts('unit-1.4', '2026-12-14', 3, 2, { bpm: 56 }))).toBe(
      'Time: 2 of 3 clean · 56 bpm',
    )
  })
  it('says passed for solo takes', () => {
    expect(drillLine('solo-space', attempts('solo-space', '2026-12-14', 2, 1))).toBe(
      'Solo: Space: 1 of 2 passed',
    )
  })
})

describe('sessionBlocks', () => {
  it('puts what was saved under the block that saved it', () => {
    const s = session('2026-12-14', { tune: 1, groove: 4, review: 3, ear: 4, solo: 6, reflect: 2 })
    const saved = [
      ...attempts('rhythm-motion', '2026-12-14', 2, 2, { bpm: 70 }),
      ...attempts('notes-find', '2026-12-14', 2, 1),
      ...attempts('ear-degree-name', '2026-12-14', 3, 2),
      ...attempts('solo-guide', '2026-12-14', 1, 1),
    ]
    const blocks = sessionBlocks(s, saved)
    expect(blocks.map((b) => [b.title, b.seconds])).toEqual([
      ['Tune', 60],
      ['Groove', 240],
      ['Review', 180],
      ['Ear and voice', 240],
      ['Application', 360],
      ['Reflect', 120],
    ])
    expect(blocks[1]!.lines).toEqual(['Constant motion: 2 of 2 clean · 70 bpm'])
    expect(blocks[2]!.lines).toEqual(['Find the note: 1 of 2 right']) // the fret cards
    expect(blocks[4]!.lines).toEqual(['Solo: Guide tones: 1 of 1 passed'])
  })
  it('files the lick of the day and its technique under Vocabulary, and Call and response under Ear and voice', () => {
    const s = session('2026-12-24', { ear: 7, vocab: 6, solo: 10, create: 3 })
    const saved = [
      attempt('ear-call-sing', { bpm: 60 }),
      attempt('tech-bend'),
      attempt('lick-top-string-shuffle-slow'),
      attempt('lick-top-string-shuffle-burst', { bpm: 80 }),
      attempt('lick-top-string-shuffle-solo', { bpm: 80 }),
      attempt('solo-guide', { bpm: 80 }),
      attempt('lick-top-string-shuffle-variation'),
    ]
    const lines = (x: typeof s) => sessionBlocks(x, saved).map((b) => [b.title, b.lines.length])
    expect(lines(s)).toEqual([
      ['Ear and voice', 1],
      ['Vocabulary', 3],
      ['Application', 2],
      ['Create', 1],
    ])
    // Until Phase 7 the Vocabulary block was Call and response; the check's Sing-match still is.
    expect(lines({ ...s, date: '2026-12-15' })[0]).toEqual(['Ear and voice', 0])
    expect(lines({ ...s, kind: 'check' })[0]).toEqual(['Drone degrees', 0])
  })
  it('names the course’s blocks by their unit, and puts what its drill or check saved under it', () => {
    const s = session('2026-12-28', { lesson: 3, groove: 4, unit: 6, review: 3, ear: 5, read: 4, solo: 8 })
    const units: Record<string, UnitId> = { groove: '1.4', unit: '1.1', ear: '1.6' }
    const blocks = s.blocks.map((b) => ({ ...b, ...(units[b.id] && { unit: units[b.id] }) }))
    const rows = sessionBlocks({ ...s, blocks }, [
      attempt('lesson-1.4'),
      attempt('unit-1.4', { bpm: 60 }),
      attempt('notes-find'),
      attempt('check-1.1'),
      attempt('review-signature'),
      attempt('ear-quality-name'),
      attempt('unit-1.5', { bpm: 60 }), // a reading day after its unit is passed: the block names no unit
      attempt('solo-guide'),
    ])
    expect(rows.map((b) => [b.title, b.lines.length])).toEqual([
      ['Lesson', 1],
      ['Time', 1],
      ['Every note', 2],
      ['Review', 1],
      ['Ear: degrees, triads and 1 4 5', 1],
      ['Reading', 1],
      ['Application', 1],
    ])
    // Past 1.1 the fret cards are Review's, and a triad climb is the unit's.
    const later = blocks.map((b) => (b.id === 'unit' ? { ...b, unit: '1.2' as const } : b))
    const next = sessionBlocks({ ...s, blocks: later }, [attempt('notes-find'), attempt('triads-climb')])
    expect(next.flatMap((b) => (b.lines.length ? [b.title] : []))).toEqual(['Triads', 'Review'])
  })
  it('shows a unit’s block stopped before it ended under the unit’s name', () => {
    const rows = sessionBlocks(session('2026-12-28', { tune: 1 }), [attempt('unit-1.3', { bpm: 50 })])
    expect(rows.map((b) => [b.id, b.title])).toEqual([
      ['tune', 'Tune'],
      ['unit', 'The major scale and its keys'],
    ])
  })
  it('names the check blocks as the check does, and finds go to its own block', () => {
    const s = { ...session('2026-12-14', { notes: 2, climb: 2, box: 2, vocab: 1 }), kind: 'check' as const }
    const blocks = sessionBlocks(s, [
      ...attempts('notes-find', '2026-12-14', 1, 1),
      ...attempts('scales-box', '2026-12-14', 1, 1),
    ])
    expect(blocks.map((b) => b.title)).toEqual([
      'Find the note',
      'Triads',
      'Minor pentatonic box',
      'Sing-match',
    ])
    expect(blocks[0]!.lines).toHaveLength(1)
    expect(blocks[2]!.lines).toEqual(['Pentatonic box: 1 of 1 right'])
  })
  it('adds the block that was stopped before it ended, and keeps unknown drills last', () => {
    const s = session('2026-12-14', { tune: 1 })
    const blocks = sessionBlocks(s, [attempt('rhythm-gap', { bpm: 60 }), attempt('mystery')])
    expect(blocks.map((b) => [b.title, b.seconds])).toEqual([
      ['Tune', 60],
      ['Groove', undefined],
      ['Other drills', undefined],
    ])
  })
})

describe('journalWeeks', () => {
  it('is empty with nothing saved', () => {
    expect(journalWeeks({ sessions: [], attempts: [], takes: [] }, '2026-12-20')).toEqual([])
  })
  it('groups sessions by Monday–Sunday week, newest first, and always has this week', () => {
    const a = { ...session('2026-12-07', { tune: 1 }), id: 1 }
    const b = { ...session('2026-12-13', { tune: 1 }), id: 2 }
    const c = { ...session('2026-12-08', { tune: 1 }), id: 3 }
    const empty = { ...session('2026-12-09', {}), id: 4 } // started and ended at once: left out
    const weeks = journalWeeks({ sessions: [a, b, c, empty], attempts: [], takes: [] }, '2026-12-22')
    expect(weeks.map((w) => [w.monday, w.sessions.map((s) => s.id)])).toEqual([
      ['2026-12-21', []],
      ['2026-12-07', [2, 3, 1]],
    ])
  })
  it('keeps a session with only attempts or takes, and a week with only free play', () => {
    const s = { ...session('2026-12-14', {}), id: 5 }
    const weeks = journalWeeks(
      {
        sessions: [s],
        attempts: [attempt('notes-find', { session: 5 })],
        takes: [take('create', '2026-11-30')],
      },
      '2026-12-14',
    )
    expect(weeks.map((w) => [w.monday, w.sessions.length])).toEqual([
      ['2026-12-14', 1],
      ['2026-11-30', 0],
    ])
  })
})

describe('takesByDrill', () => {
  it('groups takes by drill, the latest drill first and the newest take first', () => {
    const groups = takesByDrill([
      take('solo-space', '2026-12-01', { id: 1 }),
      take('create', '2026-12-05', { id: 2 }),
      take('solo-space', '2026-12-10', { id: 3 }),
    ])
    expect(groups.map((g) => [g.name, g.takes.map((t) => t.id)])).toEqual([
      ['Solo: Space', [3, 1]],
      ['Create', [2]],
    ])
  })
  it('names each song he comped, by the title its newest take says', () => {
    const summary = (title: string) => `${title}, the whole song, at 60 bpm. Heard 4 of 4 chords, no strums.`
    const groups = takesByDrill([
      take('comp-song-a', '2026-12-01', { summary: summary('Rain') }),
      take('comp-song-a', '2026-12-02', { summary: summary('Rain, slower') }),
      take('comp-song-b', '2026-12-03', { summary: summary('Snow') }),
    ])
    expect(groups.map((g) => g.name)).toEqual(['Comping: Snow', 'Comping: Rain, slower'])
  })
})

describe('listenPlan', () => {
  it('plays a solo take with its band from its first bar', () => {
    const band = { bars: [[]], style: {}, bpm: 80, mute: {} }
    const plan = listenPlan({ take: { bars: [{ index: 0, time: 12.5 }] }, band, latency: 0.02 })
    expect(plan).toEqual({ latency: 0.02, band, from: { index: 0, time: 12.5 } })
  })
  it('plays the audio alone when the take holds no band', () => {
    expect(listenPlan({ heard: [true] })).toEqual({ latency: 0 })
    expect(listenPlan(null)).toEqual({ latency: 0 })
    expect(listenPlan({ band: { bars: [] }, take: { bars: [{ index: 0, time: 1 }] } })).toEqual({
      latency: 0,
    })
  })
})
