import { useMemo, useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { chord, type QualityId } from '../../theory/chords'
import { doubleStops, embellishments } from '../../theory/embellish'
import { SCALES, scale, type ScaleId } from '../../theory/scales'
import type { FretNote } from '../../theory/types'
import { chart, voicings } from '../../theory/voicings'
import { Segmented, Select } from '../../ui/Field'
import { SCALE_OPTIONS } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'

/** The scale a chord comes from, on its own root (CLAUDE.md decision log, 2026-12-10). */
const PARENT: Record<QualityId, ScaleId> = {
  maj: 'major',
  '6': 'major',
  maj7: 'major',
  maj9: 'major',
  sus2: 'major',
  sus4: 'major',
  add9: 'major',
  aug: 'major',
  '7': 'mixolydian',
  '9': 'mixolydian',
  '11': 'mixolydian',
  '13': 'mixolydian',
  '7#9': 'mixolydian',
  '7b9': 'mixolydian',
  min: 'dorian',
  m7: 'dorian',
  m9: 'dorian',
  dim: 'locrian',
  dim7: 'locrian',
  m7b5: 'locrian',
}

type Pair = [FretNote, FretNote]
const pairName = ([a, b]: Pair) =>
  `${a.note}+${b.note} · strings ${a.string}–${b.string} · frets ${a.fret}–${b.fret}`

/** A chord shape with the scale notes around it, for hammer-ons, pull-offs, slides and double stops. */
export function EmbellishTab(props: { header: ReactNode; root: string; quality: QualityId; picked: string }) {
  const { header, root, quality, picked } = props
  const neck = useNeck()
  const [id, setId] = useState<ScaleId>(PARENT[quality])
  const [reach, setReach] = useState(2)
  const [voicing, setVoicing] = useState(picked)
  const [pair, setPair] = useState<Pair>()
  const all = useMemo(() => voicings(root, quality, neck).slice(0, 40), [root, quality, neck])
  const v = all.find((x) => chart(x, neck.capo) === voicing) ?? all[0]
  const notes = scale(root, id)
  const near = v ? embellishments(v.notes, notes, reach, neck) : []
  const stops = v ? doubleStops(v.notes, notes, reach, neck) : []
  const thirds = stops.filter(([a, b]) => a.string - b.string === 1)
  const sixths = stops.filter(([a, b]) => a.string - b.string === 2)
  const symbol = chord(root, quality).symbol

  const list = (title: string, pairs: Pair[]) => (
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {pairs.map((p) => (
          <li key={pairName(p)}>
            <button
              type="button"
              aria-pressed={pair === p}
              onClick={() => {
                setPair(p)
                playNotes(
                  p.map((n) => n.midi),
                  0,
                )
              }}
              className={`rounded-md border px-3 py-1.5 tabular-nums ${pair === p ? 'border-accent' : 'border-line hover:border-muted'}`}
            >
              {pairName(p)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <Page
      title="Chord Lab"
      board={
        <Fretboard
          notes={v?.notes ?? []}
          ghosts={near}
          rings={pair}
          label={
            v
              ? `${symbol} ${chart(v, neck.capo)} with ${SCALES[id].name} notes around it`
              : `No ${symbol} voicing`
          }
        />
      }
    >
      {header}
      <Controls>
        <Select
          label="Shape"
          value={v ? chart(v, neck.capo) : ''}
          options={all.map((v) => chart(v, neck.capo))}
          onChange={(c) => {
            setVoicing(c)
            setPair(undefined)
          }}
        />
        <Select label="Scale" value={id} options={SCALE_OPTIONS} onChange={setId} />
        <Segmented label="Reach (frets)" value={reach} options={[1, 2, 3] as const} onChange={setReach} />
      </Controls>
      <p className="text-lg">
        Faded notes: {SCALES[id].name} on {root}, within {reach} fret{reach > 1 ? 's' : ''} of each string of
        the shape. Hammer on, pull off or slide to them, then land back on the chord.
      </p>
      {list('3rds on neighboring strings', thirds)}
      {list('6ths with one string between', sixths)}
    </Page>
  )
}
