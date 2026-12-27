import { unitOf } from '../../practice/course'
import { Page } from '../../ui/Page'
import type { UnitProps } from './UnitBlock'

export function CountUnit({ unit }: UnitProps) {
  return <Page title={unitOf(unit).title}>{unitOf(unit).drill}</Page>
}
