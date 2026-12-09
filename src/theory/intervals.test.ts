import { describe, expect, it } from 'vitest'
import { degreeBetween, degreeToInterval, intervalName, intervalRole, intervalToDegree } from './intervals'

const DEGREE_INTERVALS: [string, string][] = [
  ['1', '1P'],
  ['b2', '2m'],
  ['2', '2M'],
  ['#2', '2A'],
  ['b3', '3m'],
  ['3', '3M'],
  ['4', '4P'],
  ['#4', '4A'],
  ['b5', '5d'],
  ['5', '5P'],
  ['#5', '5A'],
  ['b6', '6m'],
  ['6', '6M'],
  ['bb7', '7d'],
  ['b7', '7m'],
  ['7', '7M'],
  ['b9', '9m'],
  ['9', '9M'],
  ['#9', '9A'],
  ['11', '11P'],
  ['#11', '11A'],
  ['b13', '13m'],
  ['13', '13M'],
]

describe('degreeToInterval / intervalToDegree', () => {
  it.each(DEGREE_INTERVALS)('%s ↔ %s', (degree, interval) => {
    expect(degreeToInterval(degree)).toBe(interval)
    expect(intervalToDegree(interval)).toBe(degree)
  })

  it('rejects junk', () => {
    expect(() => degreeToInterval('x3')).toThrow()
  })
})

describe('degreeBetween', () => {
  it.each([
    ['C', 'C', '1'],
    ['C', 'Eb', 'b3'],
    ['C', 'D#', '#2'],
    ['F', 'Bb', '4'],
    ['D', 'F#', '3'],
    ['A', 'G', 'b7'],
    ['C', 'Gb', 'b5'],
    ['C', 'F#', '#4'],
    ['Bb', 'A', '7'],
    ['E', 'C', 'b6'],
  ])('%s → %s is %s', (root, note, degree) => {
    expect(degreeBetween(root, note)).toBe(degree)
  })
})

describe('intervalName', () => {
  it.each([
    ['1', 'R'],
    ['b3', 'm3'],
    ['3', 'M3'],
    ['5', 'P5'],
    ['b7', 'm7'],
    ['9', 'M9'],
    ['#11', 'A11'],
    ['b5', 'd5'],
    ['#5', 'A5'],
    ['bb7', 'd7'],
  ])('%s is %s', (degree, name) => {
    expect(intervalName(degree)).toBe(name)
  })
})

describe('intervalRole (color by interval, by spelling)', () => {
  it.each([
    ['1', 'root'],
    ['b3', 'third'],
    ['3', 'third'],
    ['5', 'fifth'],
    ['b7', 'seventh'],
    ['7', 'seventh'],
    ['bb7', 'seventh'],
    ['2', 'ninth'],
    ['9', 'ninth'],
    ['4', 'eleventh'],
    ['11', 'eleventh'],
    ['#4', 'eleventh'],
    ['#11', 'eleventh'],
    ['6', 'thirteenth'],
    ['13', 'thirteenth'],
    ['b6', 'thirteenth'],
    ['b13', 'thirteenth'],
    ['b5', 'altered'],
    ['#5', 'altered'],
    ['b9', 'altered'],
    ['#9', 'altered'],
    ['b2', 'altered'],
    ['#2', 'altered'],
  ])('%s is %s', (degree, role) => {
    expect(intervalRole(degree)).toBe(role)
  })
})
