import { useMemo, useState } from 'react'
import { bassNote, keysVoicing } from '../../audio/backing'
import type { Mix } from '../../audio/player'
import { playNotes } from '../../audio/pluck'
import { STYLES, type StyleId } from '../../audio/styles'
import { Fretboard } from '../../fretboard/Fretboard'
import { chord } from '../../theory/chords'
import { positions } from '../../theory/fretboard'
import { diatonicChords, formatBars, parseBars, renumber, type RealizedChord } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import type { Key } from '../../theory/types'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { BpmControl, PlayButton } from '../rhythm/parts'
import { CapoLine } from './CapoLine'
import { DiatonicRow } from './DiatonicRow'
import { KEY_OPTIONS, asKey, numberedFrom, realizeBars, useHarmony } from './store'
import { Timeline, type Spot } from './Timeline'
import { useBacking } from './useBacking'

const STYLE_OPTIONS = (Object.keys(STYLES) as StyleId[]).map((id) => [id, STYLES[id].name] as const)
const MIXES: [Mix, string][] = [
  ['drums', 'Drums'],
  ['bass', 'Bass'],
  ['keys', 'Keys'],
]

function tryParse(text: string) {
  try {
    return { bars: parseBars(text), error: '' }
  } catch (e) {
    return { bars: [], error: (e as Error).message }
  }
}

const hear = (c: RealizedChord) => playNotes([bassNote('R', c, c) + 12, ...keysVoicing(c, [])])

export function Harmony() {
  const h = useHarmony()
  const neck = useNeck()
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState<Spot>({ bar: 0, chord: 0 })
  const key = asKey(h.key)
  const from = (k: Key) => numberedFrom(k, h.numbering)
  const { bars: numbers, error } = useMemo(() => tryParse(h.text), [h.text])
  const bars = realizeBars(numbers, from(key))
  const heard = useBacking(playing, { bars, style: STYLES[h.style], bpm: h.bpm, mute: h.mute })
  useKeys({ ' ': () => setPlaying((p) => !p) })

  const spot = heard && heard.bar >= 0 ? heard : selected
  const shown = bars[spot.bar]?.[spot.chord] ?? bars[0]?.[0]
  // Library charts are written from the relative major; renumber them when a minor key counts from its own tonic.
  const relative = (k: Key) => numberedFrom(k, 'relative')
  const loadChart = (text: string) =>
    key.mode === 'minor' && h.numbering === 'tonic'
      ? formatBars(renumber(parseBars(text), relative(key).tonic, key.tonic))
      : text

  const setNumbering = (numbering: typeof h.numbering) => {
    if (numbering === h.numbering) return
    const [a, b] = numbering === 'tonic' ? [relative(key), key] : [key, relative(key)]
    h.set({ numbering, ...(!error && { text: formatBars(renumber(numbers, a.tonic, b.tonic)) }) })
  }

  return (
    <Page
      title="Harmony Lab"
      board={
        <Fretboard
          notes={shown ? positions(chord(shown.root, shown.quality).notes, neck) : []}
          label={shown ? `${shown.symbol} chord tones across the neck` : 'No chord yet'}
        />
      }
    >
      <Controls>
        <PlayButton playing={playing} onClick={() => setPlaying(!playing)} />
        <Select label="Key" value={h.key} options={KEY_OPTIONS} onChange={(k) => h.set({ key: k })} />
        <Select
          label="Style"
          value={h.style}
          options={STYLE_OPTIONS}
          onChange={(style) => h.set({ style, bpm: STYLES[style].bpm })}
        />
        <Select
          label="Progression library"
          value=""
          options={[['', 'Pick one…'], ...PROGRESSIONS.map((p, i) => [String(i), p.name] as const)]}
          onChange={(i) => {
            const p = PROGRESSIONS[Number(i)]!
            h.set({ text: loadChart(p.text), style: p.style, bpm: STYLES[p.style].bpm })
          }}
        />
        <BpmControl bpm={h.bpm} onChange={(bpm) => h.set({ bpm })} />
        <div role="group" aria-label="Band" className="flex flex-col gap-2">
          {MIXES.map(([m, name]) => (
            <Toggle
              key={m}
              label={name}
              checked={!h.mute[m]}
              onChange={(on) => h.set({ mute: { ...h.mute, [m]: !on } })}
            />
          ))}
        </div>
      </Controls>

      <label className="flex flex-col gap-1 text-sm text-muted">
        Chart in Nashville numbers: one number per bar, (2- 5) shares a bar. - minor, 7 dominant, maj7, /3
        slash bass.
        <input
          className="rounded-md border border-line bg-bg px-3 py-2 font-mono text-xl text-ink"
          value={h.text}
          spellCheck={false}
          onChange={(e) => h.set({ text: e.target.value })}
        />
      </label>
      <p role="alert" className="min-h-6 text-base text-accent">
        {error && `${error}. The band keeps the last chart that read.`}
      </p>

      <Timeline
        bars={bars}
        labels={h.labels}
        heard={heard && heard.bar >= 0 ? heard : null}
        selected={selected}
        onSelect={(s) => {
          setSelected(s)
          if (!playing) hear(bars[s.bar]![s.chord]!)
        }}
      />
      {heard?.index === -1 && <p className="text-lg text-muted">Count-in…</p>}

      <Controls>
        <Segmented
          label="Labels"
          value={h.labels}
          options={[
            ['nashville', 'Numbers'],
            ['roman', 'Roman'],
          ]}
          onChange={(labels) => h.set({ labels })}
        />
        {key.mode === 'minor' && (
          <Segmented
            label="Number a minor key from"
            value={h.numbering}
            options={[
              ['relative', `Relative major (${relative(key).tonic} = 1)`],
              ['tonic', `Its own tonic (${key.tonic} = 1)`],
            ]}
            onChange={setNumbering}
          />
        )}
        <Toggle label="Sevenths" checked={h.sevenths} onChange={(sevenths) => h.set({ sevenths })} />
      </Controls>
      <DiatonicRow
        chords={diatonicChords(from(key), h.sevenths)}
        labels={h.labels}
        onPick={(c) => {
          hear(c)
          h.set({ text: `${h.text.trim()} ${c.number}`.trim() })
        }}
      />
      <CapoLine keyOf={key} text={h.text} from={from} />
    </Page>
  )
}
