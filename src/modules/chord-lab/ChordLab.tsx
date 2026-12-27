import { useState } from 'react'
import { QUALITIES, chord, type QualityId } from '../../theory/chords'
import { rootFor, rootOptions, type Root } from '../../ui/constants'
import { DegreeChip } from '../../ui/DegreeChip'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { QUALITY_OPTIONS } from '../../ui/options'
import { useTab } from '../../ui/useTab'
import { colorNote } from './colorNotes'
import { EmbellishTab } from './EmbellishTab'
import { FormulaTable } from './parts'
import { VoiceLeadingTab } from './VoiceLeadingTab'
import { VoicingsTab } from './VoicingsTab'

const TABS = [
  ['voicings', 'Voicings'],
  ['leading', 'Voice leading'],
  ['embellish', 'Embellish'],
] as const

export function ChordLab() {
  const [key, setKey] = useState<Root>('C')
  const [quality, setQuality] = useState<QualityId>('maj7')
  const root = rootFor(key, QUALITIES[quality].formula)
  const [tab, setTab] = useTab(TABS)
  const [picked, setPicked] = useState('')
  const c = chord(root, quality)

  const header = (
    <>
      <Segmented label="View" value={tab} options={TABS} onChange={setTab} variant="tabs" />
      {tab !== 'leading' && (
        <section aria-label="Formula" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-display font-extrabold">{music(c.symbol)}</span>
              <span className="text-xl text-muted">{QUALITIES[quality].name}</span>
            </h2>
            <div className="flex gap-3">
              <Select
                label="Root"
                value={key}
                options={rootOptions(QUALITIES[quality].formula)}
                onChange={setKey}
              />
              <Select label="Quality" value={quality} options={QUALITY_OPTIONS} onChange={setQuality} />
            </div>
          </div>
          <FormulaTable notes={c.notes} label={`${c.symbol}: tones`} />
          <Disclosure label="What each tone does">
            <ul className="flex max-w-2xl flex-col gap-3 text-base">
              {c.notes.map((n) => (
                <li key={n.degree} className="flex items-baseline gap-3">
                  <span className="w-14 shrink-0">
                    <DegreeChip degree={n.degree} />
                  </span>
                  <span>{colorNote(n.degree, quality)}</span>
                </li>
              ))}
            </ul>
          </Disclosure>
        </section>
      )}
    </>
  )

  if (tab === 'leading') return <VoiceLeadingTab header={header} />
  if (tab === 'embellish')
    return <EmbellishTab key={quality} header={header} root={root} quality={quality} picked={picked} />
  return <VoicingsTab header={header} root={root} quality={quality} picked={picked} onPick={setPicked} />
}
