import { useState } from 'react'
import { QUALITIES, chord, type QualityId } from '../../theory/chords'
import { chart, voicings, type VoicingType } from '../../theory/voicings'
import { DegreeChip } from './DegreeChip'
import { ROOTS, type Root } from './constants'
import { Panel, Select } from './Field'
import { NoteList } from './NoteList'

const TYPES: [VoicingType | 'any', string][] = [
  ['any', 'Any'],
  ['open', 'Open'],
  ['drop2', 'Drop 2'],
  ['drop3', 'Drop 3'],
  ['shell', 'Shell'],
  ['triad+ext', 'Triad + extension'],
  ['close', 'Close'],
]

export function ChordPanel() {
  const [root, setRoot] = useState<Root>('C')
  const [quality, setQuality] = useState<QualityId>('maj7')
  const [type, setType] = useState<VoicingType | 'any'>('any')
  const c = chord(root, quality)
  const found = voicings(root, quality, type === 'any' ? {} : { type })

  return (
    <Panel title="Chords and voicings">
      <div className="flex flex-wrap gap-3">
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <Select
          label="Quality"
          value={quality}
          options={(Object.keys(QUALITIES) as QualityId[]).map(
            (q) => [q, QUALITIES[q].name] as [QualityId, string],
          )}
          onChange={setQuality}
        />
        <Select label="Voicing" value={type} options={TYPES} onChange={setType} />
      </div>
      <p className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-2xl font-semibold">{c.symbol}</span>
        {c.notes.map((n) => (
          <DegreeChip key={n.degree} degree={n.degree} note={n.note} />
        ))}
      </p>
      <p className="text-sm text-muted">
        {found.length} playable voicings{found.length > 12 && ', showing the first 12'}
      </p>
      <ul className="flex flex-col gap-2">
        {found.slice(0, 12).map((v) => (
          <li key={chart(v)} className="flex flex-wrap items-center gap-3">
            <span className="w-36 font-mono text-lg">{chart(v)}</span>
            <span className="w-28 text-sm text-muted">{v.types.join(', ')}</span>
            <NoteList notes={v.notes} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}
