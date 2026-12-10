import { useEffect, useState } from 'react'
import { Interval, Note } from 'tonal'
import { startDrone } from '../../audio/drone'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { positions } from '../../theory/fretboard'
import { degreeToInterval } from '../../theory/intervals'
import { SCALES, isMode, scale, type ScaleId } from '../../theory/scales'
import { ROOTS, type Root } from '../../ui/constants'
import { Select, Toggle } from '../../ui/Field'
import { SCALE_OPTIONS } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { standardIntervals, useNeck, useSettings } from '../../ui/settings'
import { ModeColors } from './ModeColors'
import { ScaleInfo } from './ScaleInfo'
import { mixPartner, shapesFor } from './shapes'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

export function ScaleExplorer() {
  const neck = useNeck()
  const caged = standardIntervals(useSettings((s) => s.tuning))
  const [root, setRoot] = useState<Root>('A')
  const [id, setId] = useState<ScaleId>('minor-pentatonic')
  const [from, setFrom] = useState<ScaleId>()
  // Index into the shape list (-1 = whole neck), so stepping modes stays in the same area of the neck.
  const [view, setView] = useState(-1)
  const [mix, setMix] = useState(false)
  const [drone, setDrone] = useState(false)

  useEffect(() => (drone ? startDrone(Note.midi(`${root}2`)!) : undefined), [drone, root])

  const { positions: pos, nps } = caged ? shapesFor(root, id, neck) : { positions: [], nps: [] }
  const shapes = [...pos, ...nps]
  const shape = shapes[view]
  const notes = shape?.notes ?? positions(scale(root, id), neck)
  const partner = mixPartner(id)
  const taken = new Set(notes.map((n) => `${n.string}:${n.fret}`))
  const ghosts =
    mix && partner
      ? positions(scale(root, partner), neck).filter(
          (n) =>
            !taken.has(`${n.string}:${n.fret}`) &&
            (!shape || (n.fret >= shape.window[0] - 1 && n.fret <= shape.window[1] + 1)),
        )
      : undefined
  const changed =
    from && from !== id ? SCALES[id].formula.filter((d) => !SCALES[from].formula.includes(d)) : []
  const rings = notes.filter((n) => changed.includes(n.degree))
  const name = `${root} ${SCALES[id].name}`

  const playScale = () => {
    const base = Note.midi(`${root}3`)!
    const up = SCALES[id].formula.map((d) => base + Interval.semitones(degreeToInterval(d))!)
    playNotes([...up, base + 12], 0.3)
  }

  return (
    <Page
      title="Scale and Mode Explorer"
      board={
        <Fretboard
          notes={notes}
          ghosts={ghosts}
          rings={rings}
          window={shape?.window}
          label={`${name}${shape ? `, ${shape.name}` : ' across the neck'}`}
        />
      }
    >
      <Controls>
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <Select
          label="Scale"
          value={id}
          options={SCALE_OPTIONS}
          onChange={(s) => {
            setId(s)
            setFrom(undefined)
            setView(-1)
          }}
        />
        <Select
          label="Show"
          value={shape ? view : -1}
          options={[[-1, 'Whole neck'], ...shapes.map((s, i) => [i, s.name] as const)]}
          onChange={setView}
        />
        {partner && (
          <Toggle
            label={`Mix in the ${SCALES[partner].name.toLowerCase()} (faded)`}
            checked={mix}
            onChange={setMix}
          />
        )}
        <button type="button" className={button} onClick={playScale}>
          Play the scale
        </button>
        <button type="button" aria-pressed={drone} className={button} onClick={() => setDrone(!drone)}>
          {drone ? 'Stop drone' : `Drone on ${root}`}
        </button>
      </Controls>
      {!caged && (
        <p className="text-muted">Positions assume standard tuning, so only the whole neck is shown.</p>
      )}
      {isMode(id) && (
        <ModeColors
          mode={id}
          from={from && isMode(from) ? from : undefined}
          onStep={(to) => {
            setFrom(id)
            setId(to)
          }}
        />
      )}
      <ScaleInfo root={root} id={id} />
    </Page>
  )
}
