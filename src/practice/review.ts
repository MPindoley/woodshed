import { createEmptyCard, fsrs, Rating, type CardInput } from 'ts-fsrs'
import { localDate } from './calendar'

/** A review card's schedule as saved: ts-fsrs state with its dates as ms. */
export interface Schedule {
  id: string
  /** Next review, ms. */
  due: number
  /** First review, ms. */
  added: number
  fsrs: Partial<Omit<CardInput, 'due' | 'last_review'>> & { last_review?: number }
}

const scheduler = fsrs()

/** The card after one review: Good when right (a mic pass or a right answer), Again when missed. */
export function review(prev: Schedule | undefined, id: string, ok: boolean, now: number): Schedule {
  const card = prev ? ({ ...prev.fsrs, due: prev.due } as CardInput) : createEmptyCard(now)
  const { due, last_review, ...rest } = scheduler.next(card, now, ok ? Rating.Good : Rating.Again).card
  return {
    id,
    due: +due,
    added: prev?.added ?? now,
    fsrs: { ...rest, ...(last_review && { last_review: +last_review }) },
  }
}

/** How many cards were seen for the first time today (8 new a day). */
export const newToday = (cards: Pick<Schedule, 'added'>[], now: number) =>
  cards.filter((c) => localDate(c.added) === localDate(now)).length

export const NEW_PER_DAY = 8
