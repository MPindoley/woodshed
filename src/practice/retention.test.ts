import { describe, expect, it } from 'vitest'
import { toDrop } from './retention'

const DAY = 24 * 3600 * 1000
const now = 100 * DAY
const rec = (id: number, exercise: string, daysAgo: number, starred = false) => ({
  id,
  exercise,
  time: now - daysAgo * DAY,
  starred,
})

describe('toDrop', () => {
  it('drops unstarred takes older than 14 days, keeping the first and latest of each drill', () => {
    const list = [
      rec(1, 'solo-thirds', 30),
      rec(2, 'solo-thirds', 20),
      rec(3, 'solo-thirds', 20, true),
      rec(4, 'solo-thirds', 10),
      rec(5, 'solo-thirds', 15),
      rec(6, 'create', 40),
      rec(7, 'create', 30),
    ]
    expect(toDrop(list, now)).toEqual([2, 5])
  })

  it('keeps everything from the last 14 days', () => {
    expect(toDrop([rec(1, 'create', 13), rec(2, 'create', 12), rec(3, 'create', 1)], now)).toEqual([])
  })
})
