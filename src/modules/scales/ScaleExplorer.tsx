import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Interval, Note } from 'tonal'
import { startDrone } from '../../audio/drone'
import { playRun } from '../../audio/pluck'
import { positions } from '../../theory/fretboard'
import { degreeToInterval } from '../../theory/intervals'
import { SCALES, isMode, scale, type ScaleId } from '../../theory/scales'
import { rootFor, rootOptions, type Root } from '../../ui/constants'
import { Button, Chip } from '../../ui/Button'
import { Panel, Segmented, Select, Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { SCALE_OPTIONS } from '../../ui/options'
import { Page } from '../../ui/Page'
import { standardIntervals, useNeck, useSettings } from '../../ui/settings'
import { useTab } from '../../ui/useTab'
import { CaptionedNeck } from '../chord-lab/parts'
import { BoxClimb } from './BoxDrill'
import { ModeColors } from './ModeColors'
import { ScaleInfo } from './ScaleInfo'
import { mixPartner, scaleName, shapesFor, type Shape } from './shapes'

// On a phone a row of shape chips scrolls sideways instead of wrapping into a wall (padded for the focus ring).
const CHIP_ROW =
  'flex flex-wrap gap-1.5 phone:-m-1.5 phone:flex-nowrap phone:scroll-px-1.5 phone:overflow-x-auto phone:p-1.5 phone:[contain:inline-size] phone:[&>*]:shrink-0'
// Keyboard focus brings a chip half-hidden at the row's edge fully into view (a tap never scrolls).
const reveal = (e: FocusEvent<HTMLElement>) =>
  e.target.matches(':focus-visible') && e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })

const MODES = [
  ['explore', 'Explore'],
  ['box', 'Climb a box'],
] as const

export function ScaleExplorer() {
  const [mode, setMode] = useTab(MODES)
  const header = <Segmented label="Mode" value={mode} options={MODES} onChange={setMode} variant="tabs" />
  return mode === 'box' ? <BoxClimb header={header} /> : <Explore header={header} />
}

function Explore({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const caged = standardIntervals(useSettings((s) => s.tuning))
  const [key, setKey] = useState<Root>('A')
  const [id, setId] = useState<ScaleId>('minor-pentatonic')
  const root = rootFor(key, SCALES[id].formula)
  const [from, setFrom] = useState<ScaleId>()
  // Index into the shape list (-1 = whole neck), so stepping modes stays in the same area of the neck.
  const [view, setView] = useState(-1)
  const [mix, setMix] = useState(false)
  const [drone, setDrone] = useState(false)

  useEffect(() => (drone ? startDrone(Note.midi(`${key}2`)!) : undefined), [drone, key])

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
  const name = scaleName(root, id)
  // "Blues (minor pentatonic + b5)": the plain name big, the gloss quiet.
  const [, title, gloss] = /^(.*?)\s*(?:\((.*)\))?$/.exec(name)!

  // One scale at a time: a second press starts it over, and leaving the page stops it.
  const stopScale = useRef<() => void>(undefined)
  useEffect(() => () => stopScale.current?.(), [])
  const playScale = () => {
    const base = Note.midi(`${root}3`)!
    const up = SCALES[id].formula.map((d) => base + (Interval.semitones(degreeToInterval(d))! % 12))
    stopScale.current?.()
    stopScale.current = playRun([...up, base + 12], 0.3)
  }

  const chip = (s: Shape, i: number) => (
    <Chip
      key={s.name}
      state={view === i ? 'selected' : 'idle'}
      aria-pressed={view === i}
      aria-label={`${s.short}, fret ${s.window[0] - neck.capo}`}
      onClick={() => setView(i)}
      className="leading-tight"
    >
      <span className="font-extrabold">{s.short}</span>{' '}
      <span className="text-sm font-normal">fret {s.window[0] - neck.capo}</span>
    </Chip>
  )

  return (
    <Page
      title="Scale and Mode Explorer"
      board={
        <CaptionedNeck
          notes={notes}
          ghosts={ghosts}
          rings={rings}
          window={shape?.window}
          label={`${name} · ${shape ? shape.name : 'across the neck'}${ghosts ? ` · faded: ${SCALES[partner!].name}` : ''}`}
        />
      }
    >
      {header}
      <section aria-label="Scale" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-5xl leading-none font-extrabold md:text-display">{music(title!)}</span>
            {gloss && <span className="text-xl text-muted">{music(gloss)}</span>}
          </h2>
          <div className="flex gap-3">
            <Select label="Root" value={key} options={rootOptions(SCALES[id].formula)} onChange={setKey} />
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
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button icon={<Icon name="play" size={18} />} onClick={playScale}>
            Play the scale
          </Button>
          <Button
            aria-pressed={drone}
            icon={<Icon name={drone ? 'stop' : 'volume'} size={18} />}
            onClick={() => setDrone(!drone)}
          >
            {drone ? 'Stop the drone' : `Drone on ${music(root)}`}
          </Button>
        </div>
      </section>
      {caged ? (
        <section aria-label="Shapes" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">{partner ? 'Boxes' : 'CAGED positions'}</h3>
          <div className={CHIP_ROW} onFocus={reveal}>
            <Chip state={shape ? 'idle' : 'selected'} aria-pressed={!shape} onClick={() => setView(-1)}>
              Whole neck
            </Chip>
            {pos.map((s, i) => chip(s, i))}
          </div>
          {nps.length > 0 && (
            <>
              <h3 className="pt-2 text-sm font-semibold text-muted">3 notes per string</h3>
              <div className={CHIP_ROW} onFocus={reveal}>
                {nps.map((s, i) => chip(s, pos.length + i))}
              </div>
            </>
          )}
        </section>
      ) : (
        <p className="text-base text-muted">
          Positions assume standard tuning, so only the whole neck is shown.
        </p>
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
      {partner && (
        <Panel title="Mix">
          <Toggle
            label={`Mix in the ${SCALES[partner].name.toLowerCase()} (faded)`}
            checked={mix}
            onChange={setMix}
          />
        </Panel>
      )}
    </Page>
  )
}
