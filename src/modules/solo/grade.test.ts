import { describe, expect, it } from 'vitest'
import { ask, type Graded } from './grade'

const take = (over: Partial<Graded> = {}): Graded => ({
  cut: false,
  scored: true,
  recorded: true,
  graded: null,
  lick: null,
  ...over,
})
const about = (over: Partial<Graded>) => ask(take(over), '“Shuffle call”')?.about

describe('ask', () => {
  it('asks the card first, then the lick the mic didn’t hear, then nothing', () => {
    expect(about({ lick: 'ask' })).toBe('card')
    expect(about({ lick: 'ask', graded: 'pass' })).toBe('lick')
    expect(about({ lick: 'ask', graded: 'miss' })).toBe('lick')
    expect(about({ lick: 'miss', graded: 'pass' })).toBeUndefined()
  })
  it('asks only the card when the mic heard the lick, or there is none', () => {
    expect(about({ lick: 'heard' })).toBe('card')
    expect(about({ lick: 'heard', graded: 'pass' })).toBeUndefined()
    expect(about({ graded: 'pass' })).toBeUndefined()
  })
  it('asks nothing of a take cut short by the pause, or of free play', () => {
    expect(about({ cut: true, lick: 'ask' })).toBeUndefined()
    expect(about({ scored: false })).toBeUndefined()
  })

  it('says which question is up on the buttons while a take has two', () => {
    expect(ask(take({ lick: 'ask' }), '“Shuffle call”')).toMatchObject({
      question: 'First, the card: how did it go?',
      left: 'Card: missed',
      right: 'Card: got it',
    })
    expect(ask(take({ lick: 'ask', graded: 'pass' }), '“Shuffle call”')).toMatchObject({
      question: 'Did you work in “Shuffle call”?',
      left: 'Lick: missed',
      right: 'Lick: got it',
    })
    expect(ask(take())).toMatchObject({ question: 'How did it go?', left: 'Missed', right: 'Got it' })
  })
  it('asks plainly for the player’s own grade when the mic was off', () => {
    expect(ask(take({ recorded: false }))!.question).toBe('Grade it yourself: how did it go?')
  })
})
