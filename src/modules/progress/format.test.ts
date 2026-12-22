import { describe, expect, it } from 'vitest'
import { signedMs } from './format'

describe('signedMs', () => {
  it('signs a timing offset: − early, + late', () => {
    expect([signedMs(12.4), signedMs(-8), signedMs(0)]).toEqual(['+12 ms', '−8 ms', '0 ms'])
  })
})
