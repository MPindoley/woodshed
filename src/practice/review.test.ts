import { describe, expect, it } from 'vitest'
import { newToday, review } from './review'

const MIN = 60 * 1000
const DAY = 24 * 60 * MIN
const now = new Date(2026, 11, 11, 18).getTime()

describe('review', () => {
  it('schedules a new card soon after a miss and later after a right answer', () => {
    const missed = review(undefined, 'fret:6:G', false, now)
    const got = review(undefined, 'fret:6:G', true, now)
    expect(missed).toMatchObject({ id: 'fret:6:G', added: now })
    expect(missed.due).toBeGreaterThan(now)
    expect(missed.due).toBeLessThan(now + 30 * MIN)
    expect(got.due).toBeGreaterThan(missed.due)
  })

  it('spaces a card further each time it is right, and keeps the day it was added', () => {
    let card = review(undefined, 'degree:5', true, now)
    const gaps: number[] = []
    let t: number
    for (let i = 0; i < 4; i++) {
      t = card.due
      const next = review(card, 'degree:5', true, t)
      gaps.push(next.due - t)
      card = next
    }
    expect(card.added).toBe(now)
    expect(gaps[3]!).toBeGreaterThan(gaps[1]!)
    expect(gaps[3]!).toBeGreaterThan(DAY)
  })

  it('counts the cards first seen today', () => {
    const today = new Date(2026, 11, 11, 9).getTime()
    const cards = [
      { id: 'a', due: 0, added: today, fsrs: {} },
      { id: 'b', due: 0, added: today - DAY, fsrs: {} },
    ]
    expect(newToday(cards, now)).toBe(1)
  })
})
