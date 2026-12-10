import { useState } from 'react'
import { Fretboard } from '../../fretboard/Fretboard'
import { cagedShapes } from '../../theory/caged'
import { QUALITIES } from '../../theory/chords'
import { SCALES } from '../../theory/scales'
import { ROOTS, type Root } from '../../ui/constants'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { standardIntervals, useNeck, useSettings } from '../../ui/settings'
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
  const starts = Array.from({ length: neck.frets - 3 - neck.capo }, (_, i) => i + neck.capo)

  return (
    <Page
      title="Fretboard Studio"
      board={
        <Fretboard
          notes={a.notes}
          rings={b?.notes}
          window={window}
          label={a.text + (b ? `, with ${b.text} ringed` : '')}
        />
      }
    >
      <Controls>
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <OverlayPicker label="Show" root={root} value={main} onChange={setMain} />
      </Controls>
      <p className="text-lg">{a.text}</p>
      {!caged && (
        <p className="text-muted">CAGED shapes assume standard tuning, so they are hidden in this tuning.</p>
      )}
      <Controls>
        <Toggle label="Overlap view: ring a second shape" checked={overlap} onChange={setOverlap} />
      </Controls>
      {overlap && (
        <div className="rounded-lg border border-line p-4">
          <OverlayPicker
            label="Ring"
            root={root}
            value={other}
            onChange={setOther}
            kinds={['scale', 'triads', 'caged', 'arpeggio']}
          />
          {b && <p className="mt-3 text-muted">Dashed rings: {b.text}</p>}
        </div>
      )}
      <Controls>
        <Segmented
          label="Spotlight"
          value={spot}
          options={[
            ['off', 'Off'],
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
      </Controls>
    </Page>
  )
}
