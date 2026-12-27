import { useMemo, useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { chord, type QualityId } from '../../theory/chords'
import { chart, voicings, type VoicingType } from '../../theory/voicings'
import { Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { ChordBox } from './ChordBox'
import { CaptionedNeck } from './parts'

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
const typeName = (t: VoicingType | 'any') => TYPES.find(([id]) => id === t)![1]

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
  const playedStrings = (v: (typeof all)[number]) => v.notes.map((n) => n.string).join('-')
  const sets = [...new Set(all.map(playedStrings))].sort((a, b) => b.localeCompare(a))
  const set = sets.includes(strings) ? strings : 'any'
  const list = all.filter(
    (v) =>
      (type === 'any' || v.types.includes(type)) &&
      (set === 'any' || playedStrings(v) === set) &&
      (from === 'any' || v.notes.every((n) => n.fret >= from && n.fret <= from + 4)),
  )
  const shown = list.find((v) => chart(v, neck.capo) === picked) ?? list[0]
  const symbol = chord(root, quality).symbol
  const starts = Array.from({ length: neck.frets - 3 - neck.capo }, (_, i) => i + neck.capo)
  const words = (v: (typeof all)[number]) => v.types.map(typeName).join(' · ') || `${v.fingers} fingers`
  const filters = [
    type === 'any' ? 'any type' : typeName(type),
    set === 'any' ? 'any strings' : `strings ${set}`,
    from === 'any' ? 'anywhere' : `frets ${from - neck.capo}–${from - neck.capo + 4}`,
  ].join(' · ')

  return (
    <Page
      title="Chord Lab"
      board={
        <CaptionedNeck
          notes={shown?.notes ?? []}
          window={from === 'any' ? undefined : [from, from + 4]}
          label={
            shown
              ? `${symbol} · ${chart(shown, neck.capo)} · ${words(shown)} · strings ${playedStrings(shown)}`
              : `No ${symbol} voicing matches the filters`
          }
        />
      }
    >
      {header}
      <section aria-label="Voicings" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-ink pt-3">
          <h2 className="text-xl font-extrabold">Voicings</h2>
          <p className="text-base text-muted">
            {list.length
              ? `${list.length}${list.length > SHOWN ? `, first ${SHOWN} shown` : ''} · choose one to hear it`
              : 'None match these filters'}
          </p>
        </div>
        <Disclosure label="Filters" summary={filters}>
          <Segmented label="Type" value={type} options={TYPES} onChange={setType} />
          <Controls>
            <Select
              label="Strings"
              value={set}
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
          </Controls>
          <div className="flex flex-wrap gap-x-6">
            <Toggle label="Root in the bass" checked={rootInBass} onChange={setRootInBass} />
            <Toggle label="Allow a 5-fret stretch" checked={stretch} onChange={setStretch} />
          </div>
        </Disclosure>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2">
          {list.slice(0, SHOWN).map((v) => {
            const c = chart(v, neck.capo)
            const on = v === shown
            return (
              <li key={c}>
                <Chip
                  state={on ? 'current' : 'idle'}
                  aria-current={undefined}
                  aria-pressed={on}
                  onClick={() => {
                    onPick(c)
                    playNotes(v.notes.map((n) => n.midi))
                  }}
                  className="size-full gap-1 py-2.5"
                >
                  <ChordBox notes={v.notes} strings={neck.tuning.strings.length} capo={neck.capo} />
                  <span className="text-lg font-extrabold whitespace-nowrap tabular-nums phone:text-base">
                    {c}
                  </span>{' '}
                  <span className="text-center text-sm leading-tight font-normal text-muted">{words(v)}</span>
                  <span className="sr-only">: {music(v.notes.map((n) => n.note).join(' '))}</span>
                </Chip>
              </li>
            )
          })}
        </ul>
      </section>
    </Page>
  )
}
