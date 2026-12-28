import type { Routine } from '../../practice/routine'

/** What the session does for each course unit under way, '1.1 Every note: new lesson and drill'; null with no units. */
export function courseLine({ course, blocks }: Routine) {
  const parts = (course?.units ?? []).flatMap(({ unit }) => {
    const lesson = course!.lesson?.unit === unit.id && course!.lesson.kind
    const block = blocks.find((b) => b.unit === unit.id)
    const does = [
      lesson && (lesson === 'new' ? 'new lesson' : 'one question'),
      block && (block.check ? 'check' : 'drill'),
    ].filter(Boolean)
    return does.length ? [`${unit.id} ${unit.title}: ${does.join(' and ')}`] : []
  })
  return parts.join(' · ') || null
}
