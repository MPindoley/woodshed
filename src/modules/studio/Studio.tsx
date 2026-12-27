import { useState } from 'react'
import { cagedShapes } from '../../theory/caged'
import { midiAt } from '../../theory/fretboard'
import { QUALITIES } from '../../theory/chords'
import { SCALES } from '../../theory/scales'
import { ROOTS, type Root } from '../../ui/constants'
import { Panel, Segmented, Select, Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { standardIntervals, useNeck, useSettings } from '../../ui/settings'
import { CaptionedNeck } from '../chord-lab/parts'
import { LiveReadout } from './LiveReadout'
import { DEFAULT_OVERLAY, buildOverlay, type Overlay } from './overlays'
import { OverlayPicker } from './OverlayPicker'

type Spotlight = 'off' | 'window' | 'shape'

const tonicOf = (o: Overlay): 'major' | 'minor' => {
  if (o.kind === 'scale') return SCALES[o.scale].tonic
  if (o.kind === 'caged') return o.caged
  const q = o.kind === 'triads' ? o.triad : o.quality
  return QUALITIES[q].formula.includes('b3') ? 'minor' : 'major'
}

export function Studio() {
  const neck = useNeck()
  const caged = standardIntervals(useSettings((s) => s.tuning))
  const [root, setRoot] = useState<Root>('C')
  const [main, setMain] = useState<Overlay>(DEFAULT_OVERLAY)
  const [overlap, setOverlap] = useState(false)
  const [other, setOther] = useState<Overlay>({ ...DEFAULT_OVERLAY, kind: 'caged' })
  const [spot, setSpot] = useState<Spotlight>('off')
  const [from, setFrom] = useState(5)
  const [shapeIndex, setShapeIndex] = useState(0)
  const [live, setLive] = useState(false)
  const [heard, setHeard] = useState<number | null>(null)

  const usable = (o: Overlay) => caged || o.kind !== 'caged'
  const a = usable(main) ? buildOverlay(root, main, neck) : { notes: [], text: 'No CAGED shapes' }
  const b = overlap && usable(other) ? buildOverlay(root, other, neck) : undefined
  const shapes = caged ? cagedShapes(root, tonicOf(main), neck) : []
  const shape = shapes[Math.min(shapeIndex, shapes.length - 1)]
  // The same 5-fret window as a scale position: one fret below the shape.
  const startOf = (s: (typeof shapes)[number]) =>
    Math.max(neck.capo, Math.min(...s.notes.map((n) => n.fret)) - 1)
  const window: [number, number] | undefined =
    spot === 'window'
      ? [from, from + 4]
      : spot === 'shape' && shape
        ? [startOf(shape), startOf(shape) + 4]
        : undefined
  // Live mode: every place the heard note sounds, inside the spotlight when one is set.
  const heardCells =
    live && heard !== null
      ? Array.from({ length: neck.tuning.strings.length }, (_, i) => ({
          string: i + 1,
          fret: heard - midiAt(neck.tuning, i + 1, 0),
        })).filter(
          (c) =>
            c.fret >= Math.max(neck.capo, window?.[0] ?? 0) &&
            c.fret <= Math.min(neck.frets, window?.[1] ?? Infinity),
        )
      : []
  const starts = Array.from({ length: neck.frets - 3 - neck.capo }, (_, i) => i + neck.capo)

  return (
    <Page
      title="Fretboard Studio"
      board={
        <>
          {live && <LiveReadout notes={a.notes} text={a.text} onMidi={setHeard} />}
          <CaptionedNeck
            notes={a.notes}
            rings={b?.notes}
            heard={heardCells}
            window={window}
            label={a.text + (b ? ` · ringed: ${b.text}` : '')}
          />
        </>
      }
    >
      <section aria-label="On the neck" className="flex flex-wrap items-start gap-x-5 gap-y-3">
        <Select
          label="Root"
          value={root}
          options={ROOTS.map((r) => [r, music(r)] as const)}
          onChange={setRoot}
        />
        <OverlayPicker label="Show" root={root} value={main} onChange={setMain} />
      </section>
      {!caged && (
        <p className="text-base text-muted">
          CAGED shapes assume standard tuning, so they are hidden in this tuning.
        </p>
      )}
      <div className="flex flex-wrap gap-x-6">
        <Toggle label="Live: ring the note I play" checked={live} onChange={setLive} />
        <Toggle label="Overlap: ring a second shape" checked={overlap} onChange={setOverlap} />
      </div>
      {overlap && (
        <Panel title="Second shape (dashed rings)">
          <OverlayPicker
            label="Ring"
            root={root}
            value={other}
            onChange={setOther}
            kinds={['scale', 'triads', 'caged', 'arpeggio']}
          />
          {b && <p className="text-base text-muted">Ringed: {music(b.text)}</p>}
        </Panel>
      )}
      <Panel title="Spotlight">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <Segmented
            label="Light up"
            value={spot}
            options={[
              ['off', 'Whole neck'],
              ['window', '5 frets'],
              ['shape', 'CAGED shape'],
            ]}
            onChange={setSpot}
          />
          {spot === 'window' && (
            <Select
              label="From fret"
              value={from}
              options={starts.map((f) => [f, String(f - neck.capo)] as const)}
              onChange={setFrom}
            />
          )}
          {spot === 'shape' && shapes.length > 0 && (
            <Select
              label="Shape"
              value={Math.min(shapeIndex, shapes.length - 1)}
              options={shapes.map(
                (s, i) => [i, `${s.letter} shape · from fret ${startOf(s) - neck.capo}`] as const,
              )}
              onChange={setShapeIndex}
            />
          )}
        </div>
      </Panel>
    </Page>
  )
}
