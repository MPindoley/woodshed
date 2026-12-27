import { afterEach, describe, expect, it, vi } from 'vitest'
import { addDays, calendarGrid, consistency, formatDay, localDate, weekday } from './calendar'

afterEach(() => void vi.useRealTimers())

describe('dates', () => {
  it('names a moment by its local date', () => {
    expect(localDate(new Date(2026, 11, 10, 23, 59).getTime())).toBe('2026-12-10')
    expect(localDate(new Date(2026, 0, 5, 0, 1).getTime())).toBe('2026-01-05')
  })

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addDays('2026-12-10', 0)).toBe('2026-12-10')
  })

  it('names a day in words, whatever the time zone', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 26) })
    expect(formatDay('2026-12-10', { weekday: 'long', month: 'short', day: 'numeric' }, 'en-US')).toBe(
      'Thursday, Dec 10',
    )
  })

  it('gives the year of a day from another year, and never of a month alone', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 26) })
    expect(formatDay('2025-12-26', { month: 'short', day: 'numeric' }, 'en-US')).toBe('Dec 26, 2025')
    expect(formatDay('2025-12-26', { month: 'short' }, 'en-US')).toBe('Dec')
  })

  it('counts weekdays from Monday', () => {
    expect(weekday('2026-12-07')).toBe(0)
    expect(weekday('2026-12-10')).toBe(3)
    expect(weekday('2026-12-13')).toBe(6)
  })
})

describe('calendarGrid', () => {
  it('gives 12 Monday-first weeks ending with the week of today', () => {
    const grid = calendarGrid('2026-12-10')
    expect(grid).toHaveLength(12)
    expect(grid.every((w) => w.length === 7 && weekday(w[0]!) === 0)).toBe(true)
    expect(grid.at(-1)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
    expect(grid[0]![0]).toBe('2026-09-21')
  })

  it('crosses a year boundary', () => {
    const grid = calendarGrid('2027-01-02', 2)
    expect(grid.flat()).toContain('2026-12-31')
    expect(grid[1]![0]).toBe('2026-12-28')
  })
})

describe('consistency', () => {
  it('counts practiced days in the last 7 and 30, today included, the future ignored', () => {
    const practiced = new Set([
      '2026-12-10',
      '2026-12-04',
      '2026-12-03',
      '2026-11-11',
      '2026-11-10',
      '2026-12-11',
      '2027-01-01',
    ])
    expect(consistency(practiced, '2026-12-10')).toEqual({ last7: 2, last30: 4 })
  })

  it('counts zero when nothing was played', () => {
    expect(consistency(new Set(), '2026-12-10')).toEqual({ last7: 0, last30: 0 })
  })
})
