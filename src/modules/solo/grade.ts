/** What decides which grade a take still needs. */
export interface Graded {
  /** Cut short by Today's pause: shown, never graded (no attempt saved, no tempo move). */
  cut: boolean
  /** There is a rule to grade: a card's, or a capstone's once the take is recorded and long enough (free play has none). */
  scored: boolean
  /** The mic was on. */
  recorded: boolean
  /** The card's (or the capstone's) grade. */
  graded: 'pass' | 'miss' | null
  /** The lick to work in: heard by the mic, still to ask, or the player's answer (null: no lick). */
  lick: 'heard' | 'ask' | 'pass' | 'miss' | null
}

/** One question to the player, and what ← and → answer to it. */
export interface Ask {
  about: 'card' | 'lick'
  question: string
  left: string
  right: string
}

/**
 * What a take still asks, one question at a time: the card first, then a lick the mic didn't hear. While there are
 * two, the buttons say which one is up.
 */
export function ask(d: Graded, lickTitle?: string): Ask | null {
  if (d.cut) return null
  const two = d.lick === 'ask'
  if (d.scored && !d.graded)
    return {
      about: 'card',
      question: two
        ? 'First, the card: how did it go?'
        : d.recorded
          ? 'How did it go?'
          : 'Grade it yourself: how did it go?',
      left: two ? 'Card: missed' : 'Missed',
      right: two ? 'Card: got it' : 'Got it',
    }
  return two
    ? {
        about: 'lick',
        question: `Did you work in ${lickTitle}?`,
        left: 'Lick: missed',
        right: 'Lick: got it',
      }
    : null
}

/** The player's own grade, named as theirs: the readout beside it may say the mic heard something else. */
export const yourGrade = (grade: string, miss = 'missed') =>
  `Your grade: ${grade === 'pass' ? 'got it' : miss}`
