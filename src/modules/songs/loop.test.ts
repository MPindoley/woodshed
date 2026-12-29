import { describe, expect, it } from 'vitest'
import { playOrder } from '../../theory/song'
import { SONG } from '../../theory/song.fixture'
import { barWords, beatOf, comingUp, loopOrder, pickLoop } from './loop'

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

// The fixture's first loop, on lines of two bars: |: 0 1 / [1. 2 :| [2. 3 ].
describe('comingUp', () => {
  const order = [0, 1, 2, 0, 1, 3]
  const line = (bar: number) => (b: number) => b >> 1 === bar >> 1
  it('is the next line in playing order, and only its last bar leads there', () => {
    expect(comingUp(order, 0, false, line(0))).toEqual({ bar: 2, leaves: false })
    expect(comingUp(order, 1, false, line(1))).toEqual({ bar: 2, leaves: true })
  })
  it('goes back where a repeat does, from the middle of a line too', () => {
    expect(comingUp(order, 2, false, line(2))).toEqual({ bar: 0, leaves: true })
  })
  it('starts from the top in the count-in', () => {
    expect(comingUp(order, -1, true, line(0))).toEqual({ bar: 2, leaves: false })
  })
  it('goes round when it loops, and nowhere when it ends', () => {
    expect(comingUp(order, 5, true, line(3))).toEqual({ bar: 0, leaves: true })
    expect(comingUp(order, 11, true, line(3))).toEqual({ bar: 0, leaves: true }) // the second time round
    expect(comingUp(order, 5, false, line(3))).toBeNull()
    expect(comingUp([4, 5], 1, true, line(5))).toBeNull() // all on one line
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
  expect(beatOf([7, 8])).toBe(1)
})
