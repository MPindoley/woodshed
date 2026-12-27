import { describe, expect, it } from 'vitest'
import { INTERVAL_STYLE } from './interval-colors'

describe('interval markers', () => {
  it('tell every family apart without color: by shape, or by the bar inside it', () => {
    const looks = Object.values(INTERVAL_STYLE).map((s) => `${s.shape} ${s.bar ?? '-'}`)
    expect(new Set(looks).size).toBe(looks.length)
  })
})
