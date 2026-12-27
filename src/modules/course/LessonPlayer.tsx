import { unitOf, type UnitId } from '../../practice/course'
import { Page } from '../../ui/Page'

/** A unit's lesson (`new`), or one question about a lesson learned (`recall`); `onDone` once it is answered. */
export function LessonPlayer({ unit }: { unit: UnitId; kind: 'new' | 'recall'; onDone: () => void }) {
  return <Page title={unitOf(unit).title}>{unitOf(unit).title}</Page>
}
