import type { ReactNode } from 'react'
import { Page } from '../../ui/Page'

/** Hear a short melody or rhythm and write it down: on the screen, or on paper with the two pedals. */
export function DictationTab(props: {
  tonic: string
  header: ReactNode
  /** The page's own settings (the key), folded under the drill with these; `summary` names them. */
  options?: ReactNode
  summary?: string
}) {
  return <Page title="Ear">{props.header}</Page>
}
