import { useMemo, useState } from 'react'
import { bassNote, keysVoicing } from '../../audio/backing'
import { playNotes } from '../../audio/pluck'
import { STYLES } from '../../audio/styles'
import { Fretboard } from '../../fretboard/Fretboard'
import { chord } from '../../theory/chords'
import { positions } from '../../theory/fretboard'
import { diatonicChords, formatBars, parseBars, renumber, type RealizedChord } from '../../theory/numbers'
import type { Key } from '../../theory/types'
import { Segmented, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { PlayButton } from '../rhythm/parts'
import { BandControls } from './BandControls'
import { CapoLine } from './CapoLine'
import { DiatonicRow } from './DiatonicRow'
import { asKey, numberedFrom, realizeBars, useHarmony } from './store'
import { Timeline, type Spot } from './Timeline'
import { useBacking } from './useBacking'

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
  const relative = (k: Key) => numberedFrom(k, 'relative')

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
        <BandControls />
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
