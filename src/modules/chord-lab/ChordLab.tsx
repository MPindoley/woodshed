import { useState } from 'react'
import { QUALITIES, chord, type QualityId } from '../../theory/chords'
import { ROOTS, type Root } from '../../ui/constants'
import { DegreeChip } from '../../ui/DegreeChip'
import { Segmented, Select } from '../../ui/Field'
import { QUALITY_OPTIONS } from '../../ui/options'
import { Controls } from '../../ui/Page'
import { COLOR_NOTES } from './colorNotes'
import { EmbellishTab } from './EmbellishTab'
import { VoiceLeadingTab } from './VoiceLeadingTab'
import { VoicingsTab } from './VoicingsTab'

type Tab = 'voicings' | 'leading' | 'embellish'

export function ChordLab() {
  const [root, setRoot] = useState<Root>('C')
  const [quality, setQuality] = useState<QualityId>('maj7')
  const [tab, setTab] = useState<Tab>('voicings')
  const [picked, setPicked] = useState('')
  const c = chord(root, quality)

  const header = (
    <>
      <Controls>
        <Segmented
          label="View"
          value={tab}
          options={[
            ['voicings', 'Voicings'],
            ['leading', 'Voice leading'],
            ['embellish', 'Embellish'],
          ]}
          onChange={setTab}
        />
        {tab !== 'leading' && (
          <>
            <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
            <Select label="Quality" value={quality} options={QUALITY_OPTIONS} onChange={setQuality} />
          </>
        )}
      </Controls>
      {tab !== 'leading' && (
        <section aria-label="Formula" className="flex flex-col gap-3">
          <p className="text-2xl font-semibold">
            {c.symbol} <span className="text-lg font-normal text-muted">{QUALITIES[quality].name}</span>
          </p>
          <ul className="grid gap-2 md:grid-cols-2">
            {c.notes.map((n) => (
              <li key={n.degree} className="flex items-start gap-3">
                <DegreeChip degree={n.degree} note={n.note} />
                <span className="text-muted">{COLOR_NOTES[n.degree]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )

  if (tab === 'leading') return <VoiceLeadingTab header={header} />
  if (tab === 'embellish')
    return <EmbellishTab key={quality} header={header} root={root} quality={quality} picked={picked} />
  return <VoicingsTab header={header} root={root} quality={quality} picked={picked} onPick={setPicked} />
}
