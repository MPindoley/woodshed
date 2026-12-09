import { useState } from 'react'
import {
  STRING_SETS,
  TRIAD_QUALITIES,
  triads,
  type Inversion,
  type StringSet,
  type TriadQuality,
} from '../../theory/triads'
import { voiceLead } from '../../theory/voice-leading'
import { ROOTS, type Root } from './constants'
import { Panel, Select } from './Field'
import { NoteList } from './NoteList'

const INVERSIONS: [string, string][] = [
  ['0', 'Root position'],
  ['1', '1st inversion'],
  ['2', '2nd inversion'],
]

const SUFFIX: Record<string, TriadQuality> = {
  '': 'maj',
  m: 'min',
  dim: 'dim',
  '°': 'dim',
  aug: 'aug',
  '+': 'aug',
}

/** Letter triads like "G Em F#dim"; anything else is skipped. */
const parseTriads = (text: string) =>
  text.split(/\s+/).flatMap((t) => {
    const m = /^([A-G][b#]?)(m|dim|°|aug|\+)?$/.exec(t)
    return m ? [{ root: m[1]!, quality: SUFFIX[m[2] ?? '']! }] : []
  })

export function TriadPanel() {
  const [root, setRoot] = useState<Root>('C')
  const [quality, setQuality] = useState<TriadQuality>('maj')
  const [inversion, setInversion] = useState('2')
  const [set, setSet] = useState<StringSet>('2-3-4')
  const [line, setLine] = useState('G C D')

  const chords = parseTriads(line)
  const start = chords[0] && triads(chords[0].root, chords[0].quality, 0, set)[0]
  const path = chords.length ? voiceLead(chords, set, start) : []

  return (
    <Panel title="Triads">
      <div className="flex flex-wrap gap-3">
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <Select label="Quality" value={quality} options={TRIAD_QUALITIES} onChange={setQuality} />
        <Select label="Inversion" value={inversion} options={INVERSIONS} onChange={setInversion} />
        <Select
          label="Strings"
          value={set}
          options={Object.keys(STRING_SETS) as StringSet[]}
          onChange={setSet}
        />
      </div>
      <ul className="flex flex-col gap-2">
        {triads(root, quality, Number(inversion) as Inversion, set).map((v) => (
          <li key={v[0]!.fret}>
            <NoteList notes={v} />
          </li>
        ))}
      </ul>
      <label className="flex flex-col gap-1 text-sm text-muted">
        Voice-lead these triads on strings {set}
        <input
          className="rounded-md border border-line bg-bg px-2 py-1.5 font-mono text-lg text-ink"
          value={line}
          onChange={(e) => setLine(e.target.value)}
        />
      </label>
      <ol className="flex flex-col gap-2">
        {path.map((v, i) => (
          <li key={i} className="flex items-center gap-3">
            <span className="w-14 font-semibold">{line.split(/\s+/)[i]}</span>
            <NoteList notes={v} />
          </li>
        ))}
      </ol>
    </Panel>
  )
}
