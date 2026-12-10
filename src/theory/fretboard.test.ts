import { describe, expect, it } from 'vitest'
import { TUNINGS, midiAt, nearestString, placePhrase, positions } from './fretboard'

const where = (ps: { string: number; fret: number }[]) => ps.map((p) => `${p.string}:${p.fret}`).sort()

describe('tunings', () => {
  it.each([
    ['standard', [64, 59, 55, 50, 45, 40]],
    ['half-step-down', [63, 58, 54, 49, 44, 39]],
    ['drop-d', [64, 59, 55, 50, 45, 38]],
    ['dadgad', [62, 57, 55, 50, 45, 38]],
    ['open-g', [62, 59, 55, 50, 43, 38]],
  ] as const)('%s open strings 1→6', (id, midis) => {
    expect([1, 2, 3, 4, 5, 6].map((s) => midiAt(TUNINGS[id], s, 0))).toEqual(midis)
  })

  it('counts frets up from the open string', () => {
    expect(midiAt(TUNINGS.standard, 6, 5)).toBe(45)
    expect(midiAt(TUNINGS.standard, 1, 22)).toBe(86)
  })
})

describe('positions', () => {
  it('finds all twelve Cs on a 22-fret neck', () => {
    expect(where(positions([{ note: 'C', degree: '1' }]))).toEqual(
      ['1:8', '1:20', '2:1', '2:13', '3:5', '3:17', '4:10', '4:22', '5:3', '5:15', '6:8', '6:20'].sort(),
    )
  })

  it('reaches fret 24 on a 24-fret neck', () => {
    const es = positions([{ note: 'E', degree: '1' }], { frets: 24 }).filter((p) => p.string === 1)
    expect(es.map((p) => p.fret)).toEqual([0, 12, 24])
  })

  it('hides frets below the capo', () => {
    const es = positions([{ note: 'E', degree: '1' }], { capo: 2 }).filter((p) => p.string === 1)
    expect(es.map((p) => p.fret)).toEqual([12])
  })

  it('keeps the spelling and degree it was given', () => {
    const [bb] = positions([{ note: 'Bb', degree: '4' }])
    expect(bb).toMatchObject({ note: 'Bb', degree: '4' })
  })

  it('follows the tuning', () => {
    const lowDs = positions([{ note: 'D', degree: '1' }], { tuning: TUNINGS['drop-d'] }).filter(
      (p) => p.string === 6,
    )
    expect(lowDs.map((p) => p.fret)).toEqual([0, 12])
  })
})

describe('tuner string guess', () => {
  it('picks the open string nearest a pitch, in the current tuning', () => {
    expect(nearestString(TUNINGS.standard, 40)).toBe(6)
    expect(nearestString(TUNINGS.standard, 41.4)).toBe(6) // a sharp low E
    expect(nearestString(TUNINGS.standard, 46)).toBe(5) // Bb2: closest to A2
    expect(nearestString(TUNINGS.standard, 64)).toBe(1)
    expect(nearestString(TUNINGS['drop-d'], 38.2)).toBe(6)
    expect(nearestString(TUNINGS.dadgad, 57)).toBe(2) // A3
  })
})

describe('placePhrase', () => {
  const cells = (ps: ({ string: number; fret: number } | null)[]) =>
    ps.map((p) => p && `${p.string}:${p.fret}`)

  it('puts a phrase in the window, each note near the last', () => {
    expect(cells(placePhrase([55, 57, 59, 62], [2, 6]))).toEqual(['4:5', '3:2', '3:4', '2:3'])
  })

  it('moves the whole phrase by octaves to fit, keeping its shape', () => {
    const p = placePhrase([67, 69, 71, 74], [2, 6])
    expect(cells(p)).toEqual(['4:5', '3:2', '3:4', '2:3'])
    expect(p.map((c) => c?.midi)).toEqual([55, 57, 59, 62])
  })

  it('uses open strings at the nut and stays above a capo', () => {
    expect(cells(placePhrase([64, 59], [0, 4]))).toEqual(['1:0', '2:0'])
    expect(cells(placePhrase([64], [2, 6], { capo: 2 }))).toEqual(['2:5'])
  })
})
