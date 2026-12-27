import { useMemo, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import { playNotes } from '../../audio/pluck'
import { chord, type QualityId } from '../../theory/chords'
import { PARENT } from '../../theory/solo'
import { doubleStops, embellishments } from '../../theory/embellish'
import { SCALES, scale, type ScaleId } from '../../theory/scales'
import type { FretNote } from '../../theory/types'
import { chart, stringFrets, voicings } from '../../theory/voicings'
import { Chip } from '../../ui/Button'
import { Panel, Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { SCALE_OPTIONS } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { CaptionedNeck } from './parts'

type Pair = [FretNote, FretNote]

/** A chord shape with the scale notes around it, for hammer-ons, pull-offs, slides and double stops. */
export function EmbellishTab(props: { header: ReactNode; root: string; quality: QualityId; picked: string }) {
  const { header, root, quality, picked } = props
  const neck = useNeck()
  const pairName = (p: Pair) => `${p[0].note}+${p[1].note} · ${stringFrets([p], neck.capo)}`
  const [id, setId] = useState<ScaleId>(PARENT[quality])
  const [reach, setReach] = useState(2)
  const [voicing, setVoicing] = useState(picked)
  // The picked double stop, by name: the pairs are rebuilt every render, so arrays never compare equal.
  const [stop, setStop] = useState<string>()
  const all = useMemo(() => voicings(root, quality, neck).slice(0, 40), [root, quality, neck])
  const v = all.find((x) => chart(x, neck.capo) === voicing) ?? all[0]
  const notes = scale(root, id)
  const near = v ? embellishments(v.notes, notes, reach, neck) : []
  const stops = v ? doubleStops(v.notes, notes, reach, neck) : []
  const thirds = stops.filter(([a, b]) => a.string - b.string === 1)
  const sixths = stops.filter(([a, b]) => a.string - b.string === 2)
  const pair = stops.find((p) => pairName(p) === stop)
  const symbol = chord(root, quality).symbol
  const mode =
    id === 'phrygian-dominant' ? ` (the 5th mode of ${Note.transpose(root, '4P')} harmonic minor)` : ''

  const list = (title: string, pairs: Pair[]) => (
    <div className="flex flex-col gap-2">
      <h3 className="text-base font-extrabold">{title}</h3>
      {pairs.length ? (
        <ul className="flex flex-wrap gap-2">
          {pairs.map((p) => (
            <li key={pairName(p)}>
              <Chip
                state={pair === p ? 'selected' : 'idle'}
                aria-pressed={pair === p}
                onClick={() => {
                  setStop(pairName(p))
                  playNotes(
                    p.map((n) => n.midi),
                    0,
                  )
                }}
                className="py-1.5"
              >
                <span className="text-lg font-extrabold">
                  {music(p[0].note)} + {music(p[1].note)}
                </span>
                <span className="text-sm font-normal">{stringFrets([p], neck.capo)}</span>
              </Chip>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted">None within {reach} frets of this shape.</p>
      )}
    </div>
  )

  return (
    <Page
      title="Chord Lab"
      board={
        <CaptionedNeck
          notes={v?.notes ?? []}
          ghosts={near}
          rings={pair}
          label={
            v
              ? `${symbol} · ${chart(v, neck.capo)}${pair ? ` · ringed: ${pair[0].note}+${pair[1].note}` : ''} · faded: ${SCALES[id].name}`
              : `No ${symbol} voicing`
          }
        />
      }
    >
      {header}
      <section aria-label="Embellish" className="flex flex-col gap-4 border-t border-ink pt-3">
        <h2 className="text-xl font-extrabold">Around the shape</h2>
        <p className="max-w-2xl text-lg">
          Faded notes: {music(`${SCALES[id].name} on ${root}${mode}: ${SCALES[id].formula.join(' ')}`)},
          within {reach} fret{reach > 1 ? 's' : ''} of each string of the shape. Hammer on, pull off or slide
          to them, then land back on the chord.
        </p>
        {list('Double stops in 3rds, on neighboring strings', thirds)}
        {list('Double stops in 6ths, one string between', sixths)}
      </section>
      <Panel title="Shape and scale">
        <Controls>
          <Select
            label="Shape"
            value={v ? chart(v, neck.capo) : ''}
            options={all.map((v) => chart(v, neck.capo))}
            onChange={(c) => {
              setVoicing(c)
              setStop(undefined)
            }}
          />
          <Select label="Scale" value={id} options={SCALE_OPTIONS} onChange={setId} />
          <Segmented label="Reach (frets)" value={reach} options={[1, 2, 3] as const} onChange={setReach} />
        </Controls>
      </Panel>
    </Page>
  )
}
