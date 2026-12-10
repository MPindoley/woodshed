import { useMemo, useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { chord, type QualityId } from '../../theory/chords'
import { chart, voicings, type VoicingType } from '../../theory/voicings'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'

const TYPES: [VoicingType | 'any', string][] = [
  ['any', 'Any'],
  ['open', 'Open'],
  ['close', 'Close'],
  ['drop2', 'Drop 2'],
  ['drop3', 'Drop 3'],
  ['shell', 'Shell'],
  ['triad+ext', 'Triad + ext'],
]
const SHOWN = 48

export function VoicingsTab(props: {
  header: ReactNode
  root: string
  quality: QualityId
  picked: string
  onPick: (chart: string) => void
}) {
  const { header, root, quality, picked, onPick } = props
  const neck = useNeck()
  const [type, setType] = useState<VoicingType | 'any'>('any')
  const [strings, setStrings] = useState('any')
  const [from, setFrom] = useState<number | 'any'>('any')
  const [rootInBass, setRootInBass] = useState(true)
  const [stretch, setStretch] = useState(false)

  const all = useMemo(
    () => voicings(root, quality, { ...neck, rootInBass, maxSpan: stretch ? 4 : 3 }),
    [root, quality, neck, rootInBass, stretch],
  )
  const playedStrings = (v: (typeof all)[number]) => v.notes.map((n) => n.string).join(' ')
  const sets = [...new Set(all.map(playedStrings))].sort((a, b) => b.localeCompare(a))
  const list = all.filter(
    (v) =>
      (type === 'any' || v.types.includes(type)) &&
      (strings === 'any' || playedStrings(v) === strings) &&
      (from === 'any' || v.notes.every((n) => n.fret >= from && n.fret <= from + 4)),
  )
  const shown = list.find((v) => chart(v, neck.capo) === picked) ?? list[0]
  const symbol = chord(root, quality).symbol
  const starts = Array.from({ length: neck.frets - 3 - neck.capo }, (_, i) => i + neck.capo)

  return (
    <Page
      title="Chord Lab"
      board={
        <Fretboard
          notes={shown?.notes ?? []}
          window={from === 'any' ? undefined : [from, from + 4]}
          label={
            shown ? `${symbol} voiced ${chart(shown, neck.capo)}` : `No ${symbol} voicing matches the filters`
          }
        />
      }
    >
      {header}
      <Controls>
        <Segmented label="Type" value={type} options={TYPES} onChange={setType} />
        <Select
          label="Strings"
          value={sets.includes(strings) ? strings : 'any'}
          options={[['any', 'Any'], ...sets.map((s) => [s, s] as const)]}
          onChange={setStrings}
        />
        <Select
          label="Position"
          value={from}
          options={[
            ['any', 'Anywhere'],
            ...starts.map((f) => [f, `Frets ${f - neck.capo}–${f - neck.capo + 4}`] as const),
          ]}
          onChange={setFrom}
        />
        <Toggle label="Root in the bass" checked={rootInBass} onChange={setRootInBass} />
        <Toggle label="Allow a 5-fret stretch" checked={stretch} onChange={setStretch} />
      </Controls>
      <p className="text-muted">
        {list.length
          ? `${list.length} voicing${list.length === 1 ? '' : 's'}${list.length > SHOWN ? `, first ${SHOWN} shown` : ''}. Click one to see and hear it.`
          : 'No voicing matches these filters.'}
      </p>
      <ul className="flex flex-wrap gap-2">
        {list.slice(0, SHOWN).map((v) => {
          const c = chart(v, neck.capo)
          const on = v === shown
          return (
            <li key={c}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${c}: ${v.notes.map((n) => n.note).join(' ')}`}
                onClick={() => {
                  onPick(c)
                  playNotes(v.notes.map((n) => n.midi))
                }}
                className={`flex flex-col items-start rounded-md border px-3 py-2 text-left ${on ? 'border-accent' : 'border-line hover:border-muted'}`}
              >
                <span className="font-mono text-lg">{c}</span>
                <span className="text-sm text-muted">{v.types.join(', ') || `${v.fingers} fingers`}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Page>
  )
}
