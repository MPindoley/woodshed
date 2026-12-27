import { describe, expect, it } from 'vitest'
import { signedCents, signedMs } from './format'

describe('signedMs', () => {
  it('signs a timing offset: − early, + late', () => {
    expect([signedMs(12.4), signedMs(-8), signedMs(0)]).toEqual(['+12 ms', '−8 ms', '0 ms'])
  })
})

describe('signedCents', () => {
  it('rounds to whole cents and gives no sign to 0', () => {
    expect([signedCents(0.995), signedCents(-12.4), signedCents(0.3), signedCents(-0.2)]).toEqual([
      '+1¢',
      '−12¢',
      '0¢',
      '0¢',
    ])
  })
})
