// The course's lessons (step 8.1): three to five cards, the last a question, and the questions for recall days.
import type { UnitId } from './course'
import type { Lesson, Question } from './lesson-lines'
import { LEVEL_1 } from './lessons-1'
import { LEVEL_2 } from './lessons-2'

const LESSONS: Record<UnitId, Lesson> = { ...LEVEL_1, ...LEVEL_2 }

export const lessonOf = (id: UnitId): Lesson => LESSONS[id]

/** The question a recall day asks (`day` from `dayNumber`). */
export const recallOf = (id: UnitId, day: number): Question => LESSONS[id].recall[day % 3]!
