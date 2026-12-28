import { describe, expect, it } from 'vitest'
import { playOrder } from '../../theory/song'
import { SONG } from '../../theory/song.fixture'
import { barWords, beatOf, loopOrder, pickLoop } from './loop'

// The fixture: |: 0 1 [1. 2 :| [2. 3 ] then 4 5 6 7.
describe('loopOrder', () => {
  it('plays a repeat that is inside the loop, each ending on its pass', () => {
    expect(loopOrder(SONG.bars, [0, 4])).toEqual([0, 1, 2, 0, 1, 3])
    expect(loopOrder(SONG.bars, [0, 8])).toEqual(playOrder(SONG.bars))
    expect(loopOrder(SONG.bars, [4, 8])).toEqual([4, 5, 6, 7])
  })
  it('plays the bars straight through when the loop cuts a repeat', () => {
    expect(loopOrder(SONG.bars, [0, 3])).toEqual([0, 1, 2]) // without its second ending
    expect(loopOrder(SONG.bars, [1, 3])).toEqual([1, 2])
    expect(loopOrder(SONG.bars, [3, 6])).toEqual([3, 4, 5]) // from inside the second ending
    expect(loopOrder(SONG.bars, [3, 4])).toEqual([3])
  })
})

describe('pickLoop', () => {
  it('runs from the first bar tapped to the last, either way round', () => {
    expect(pickLoop(4, 7)).toEqual([4, 8])
    expect(pickLoop(7, 4)).toEqual([4, 8])
    expect(pickLoop(5, 5)).toEqual([5, 6])
  })
})

it('names bars from 1', () => {
  expect(barWords([4, 8])).toBe('bars 5–8')
  expect(barWords([4, 5])).toBe('bar 5')
})

it('counts a compound meter in dotted quarters', () => {
  expect(beatOf([4, 4])).toBe(1)
  expect(beatOf([3, 4])).toBe(1)
  expect(beatOf([6, 8])).toBe(1.5)
  expect(beatOf([12, 8])).toBe(1.5)
  expect(beatOf([3, 8])).toBe(1)
})
