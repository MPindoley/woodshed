import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { bassNote, keysVoicing } from '../../audio/backing'
import { playNotes } from '../../audio/pluck'
import { STYLES } from '../../audio/styles'
import { saveSong } from '../../data/songs'
import { chord } from '../../theory/chords'
import { positions } from '../../theory/fretboard'
import { diatonicChords, formatBars, parseBars, renumber, type RealizedChord } from '../../theory/numbers'
import { chartFor, PROGRESSIONS } from '../../theory/progressions'
import type { Key } from '../../theory/types'
import { Button, Cross } from '../../ui/Button'
import { Panel, Segmented, TextInput, Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { CaptionedNeck } from '../chord-lab/parts'
import { PlayButton } from '../rhythm/parts'
import { readChart, timeOf, typedSong } from '../songs/chart'
import { BandButton } from './BandControls'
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
  const { bars: read, error } = useMemo(() => tryParse(h.text), [h.text])
  // While the text doesn't read, the page shows what the band plays: the last chart that did.
  const [last, setLast] = useState(read)
  if (read.length && read !== last) setLast(read)
  const numbers = read.length ? read : last
  const problem = error || (read.length ? '' : 'The chart is empty')
  const bars = realizeBars(numbers, from(key))
  const heard = useBacking(playing, { bars, style: STYLES[h.style], bpm: h.bpm, mute: h.mute })
  const toggle = () => setPlaying((p) => !p && bars.length > 0)
  useKeys({ ' ': toggle, ArrowRight: toggle })

  // The key's chords from its home chord up, whatever the numbers count from.
  const inKey = diatonicChords(from(key), h.sevenths)
  const home = inKey.findIndex((c) => c.root === key.tonic)
  const row = [...inKey.slice(home), ...inKey.slice(0, home)]

  const spot = heard && heard.bar >= 0 ? heard : selected
  const shown = bars[spot.bar]?.[spot.chord] ?? bars[0]?.[0]
  const relative = (k: Key) => numberedFrom(k, 'relative')

  const setNumbering = (numbering: typeof h.numbering) => {
    if (numbering === h.numbering) return
    const [a, b] = numbering === 'tonic' ? [relative(key), key] : [key, relative(key)]
    h.set({ numbering, text: formatBars(renumber(read, a.tonic, b.tonic)) })
  }

  const navigate = useNavigate()
  const [unsaved, setUnsaved] = useState('')
  const [saving, setSaving] = useState(false)
  const saveAsSong = async () => {
    setSaving(true) // until the page goes: a second tap would save another
    const name = PROGRESSIONS.find((p) => chartFor(p, key, h.numbering) === h.text.trim())?.name
    try {
      const song = typedSong({
        title: (name ?? h.text.trim()).slice(0, 120),
        key,
        bpm: h.bpm,
        style: h.style,
        text: h.text.trim(),
        bars: readChart(h.text, key, h.numbering, timeOf(h.style)),
      })
      await saveSong(song)
      void navigate(`/songs?song=${song.id}`)
    } catch (e) {
      setUnsaved((e as Error).message)
      setSaving(false)
    }
  }

  return (
    <Page
      title="Harmony Lab"
      board={
        <CaptionedNeck
          notes={shown ? positions(chord(shown.root, shown.quality).notes, neck) : []}
          label={shown ? `${shown.symbol} chord tones across the neck` : 'No chord yet'}
        />
      }
    >
      <section aria-label="Chart" className="flex flex-col gap-1.5">
        <TextInput
          label="Chart in Nashville numbers"
          aria-describedby="chart-help"
          value={h.text}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(e) => h.set({ text: e.target.value })}
          size="lg"
          className="tracking-wide"
        />
        {/* The error takes the help line's place, so the chart below doesn't jump as you type. */}
        {!problem && (
          <p id="chart-help" className="text-sm text-muted">
            One number per bar; (2- 5) shares a bar. - minor, 7 dominant, maj7, /3 slash bass. Roman numerals
            work too: V7/V is the 5 of 5.
          </p>
        )}
        <p role="alert" className="flex items-center gap-2 text-base font-semibold">
          {problem && (
            <>
              <Cross className="size-4 shrink-0" />
              <span>
                {problem}.{' '}
                {last.length
                  ? 'The band keeps the last chart that read.'
                  : 'Start waits for a chart that reads.'}
              </span>
            </>
          )}
        </p>
      </section>

      {/* Above the chart, so Start and Stop stay on a phone's first screen however long the chart is. */}
      <div className="flex flex-wrap items-center gap-3">
        <PlayButton
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          playing={playing}
          disabled={!bars.length}
          onClick={toggle}
          className="phone:flex-1"
        />
        <p className="min-w-28 text-lg text-muted tabular-nums" aria-live="polite">
          {!heard
            ? `${bars.length} ${bars.length === 1 ? 'bar' : 'bars'}`
            : heard.index === -1
              ? 'Count-in…'
              : `Bar ${heard.bar + 1} of ${bars.length}`}
        </p>
        <BandButton />
      </div>

      <Timeline
        bars={bars}
        songKey={key}
        labels={h.labels}
        heard={heard && heard.bar >= 0 ? heard : null}
        selected={selected}
        onSelect={(s) => {
          setSelected(s)
          if (!playing) hear(bars[s.bar]![s.chord]!)
        }}
      />

      <div className="flex flex-wrap items-center gap-x-4">
        <Button
          variant="ghost"
          className="-ml-4"
          disabled={saving || !!problem}
          onClick={() => void saveAsSong()}
        >
          Save as a song
        </Button>
        <p role="alert" className="text-base">
          {unsaved && `✗ ${unsaved}`}
        </p>
      </div>

      <Panel title="Chords in the key">
        <DiatonicRow
          chords={row}
          songKey={key}
          labels={h.labels}
          onPick={(c) => {
            hear(c)
            h.set({ text: `${h.text.trim()} ${c.number}`.trim() })
          }}
        />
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
                ['relative', music(`Relative major (${relative(key).tonic} = 1)`)],
                ['tonic', music(`Its own tonic (${key.tonic} = 1)`)],
              ]}
              // Renumbering needs a chart that reads: typed numbers would mean other chords.
              disabled={!!problem}
              onChange={setNumbering}
            />
          )}
          <Toggle label="Sevenths" checked={h.sevenths} onChange={(sevenths) => h.set({ sevenths })} />
        </Controls>
      </Panel>

      <Panel title="Capo">
        <CapoLine keyOf={key} bars={numbers} from={from} />
      </Panel>
    </Page>
  )
}
