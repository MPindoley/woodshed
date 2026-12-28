import { useMemo, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import { playNotes } from '../../audio/pluck'
import { MAJOR_KEYS, parallelMinor, relativeMinor } from '../../theory/scales'
import { Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useListen } from '../../ui/useListen'
import { CaptionedNeck } from '../chord-lab/parts'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'
import { boxClimb } from './shapes'

export type BoxNumber = 1 | 2 | 3 | 4 | 5

const MINOR_KEYS = MAJOR_KEYS.map(relativeMinor)

/**
 * Drill: climb one pentatonic box string by string, up from the low E and back down. Name the string, find its
 * notes in the box, then show them; before the answer the board shows where your hand is.
 */
export function BoxDrill(props: {
  tonic: string
  box: BoxNumber
  header: ReactNode
  /** Minor by default (the blues levels). */
  kind?: 'major' | 'minor'
  /** The drill's settings, folded below it (the Scales page). */
  setup?: ReactNode
}) {
  const { box, header, kind = 'minor', setup } = props
  const tonic = kind === 'minor' ? parallelMinor(props.tonic) : props.tonic
  const neck = useNeck()
  const { capo } = neck
  const steps = useMemo(() => boxClimb(tonic, kind, box, neck), [tonic, kind, box, neck])
  const [i, setI] = useState(0)
  // Start over when the box changes.
  const signature = `${tonic} ${kind} ${box} ${capo}`
  const [seen, setSeen] = useState(signature)
  if (seen !== signature) {
    setSeen(signature)
    setI(0)
  }
  const at = steps.length ? i % steps.length : 0
  const cur = steps[at]
  const prev = at > 0 ? steps[at - 1] : undefined
  const drill = useDrill(
    () => setI((x) => x + 1),
    () =>
      cur &&
      playNotes(
        cur.notes.map((n) => n.midi),
        0.3,
      ),
    { exercise: 'scales-box', item: cur ? `box ${box} string ${cur.string}` : '' },
  )
  const listen = useListen(cur ? [cur.notes] : [], drill.turn, (cents) => drill.pass({ cents }))
  const frets = steps.flatMap((s) => s.notes.map((n) => n.fret))
  const window: [number, number] | undefined = frets.length
    ? [Math.min(...frets), Math.max(...frets)]
    : undefined
  const name = `${music(tonic)} ${kind} pentatonic, box ${box}`
  const shown = drill.revealed

  return (
    <Page
      title="Pentatonic box climb"
      board={
        <CaptionedNeck
          notes={shown ? (cur?.notes ?? []) : (prev?.notes ?? [])}
          ghosts={shown ? prev?.notes : undefined}
          rings={cur?.notes.filter((n) => listen.got.includes(n.midi))}
          window={window}
          label={
            !cur
              ? 'This box does not fit on the neck'
              : shown
                ? `${name} · string ${cur.string}${prev ? ` · faded: string ${prev.string}` : ''}`
                : prev
                  ? `Your hand is on string ${prev.string}`
                  : 'Answer hidden'
          }
        />
      }
    >
      {header}
      {cur ? (
        <>
          <div className="flex flex-col gap-3">
            <p className="text-base text-muted">
              {name}: up the strings and back down
              {window && `, from fret ${window[0] - capo}`}
            </p>
            {/* On a phone the climb folds into two rows: up, then down. */}
            <ol
              className="grid max-w-xl grid-cols-6 gap-1.5 md:max-w-3xl md:grid-cols-12"
              aria-label="Strings"
            >
              {steps.map((s, k) => (
                <li key={k}>
                  <Chip
                    state={k === at ? 'current' : k < at ? 'done' : 'idle'}
                    onClick={() => setI(k)}
                    aria-label={`String ${s.string}, going ${s.up ? 'up' : 'down'}${k < at ? ', done' : ''}`}
                    className="w-full px-1 text-lg font-extrabold"
                  >
                    {s.string}
                  </Chip>
                </li>
              ))}
            </ol>
          </div>
          <DrillCard
            drill={drill}
            listen={listen}
            prompt={`String ${cur.string}`}
            detail={`Box ${box} · going ${cur.up ? 'up' : 'down'}`}
            playHint="Play the box’s notes on this string, one at a time."
            answer={
              <>
                fret{cur.notes.length === 1 ? '' : 's'} {cur.notes.map((n) => n.fret - capo).join(' ')}
                <span className="block text-base text-muted">
                  {cur.notes.map((n) => `${music(n.note)} (${music(n.degree)})`).join(', ')}
                </span>
              </>
            }
          />
        </>
      ) : (
        <p className="text-lg">
          This box does not fit on the neck with this capo and fret count. Try another box.
        </p>
      )}
      {setup}
    </Page>
  )
}

const KINDS = [
  ['minor', 'Minor'],
  ['major', 'Major'],
] as const

/** The Scales page's "Climb a box" mode: the drill with its key, kind and box folded below it. */
export function BoxClimb({ header }: { header: ReactNode }) {
  const [kind, setKind] = useState<'major' | 'minor'>('minor')
  const [tonic, setTonic] = useState('A')
  const [box, setBox] = useState<BoxNumber>(1)
  const keys = kind === 'minor' ? MINOR_KEYS : MAJOR_KEYS
  const setup = (
    <Disclosure label="Box" summary={`${music(tonic)} ${kind} pentatonic · box ${box}`}>
      <Controls>
        <Segmented
          label="Pentatonic"
          value={kind}
          options={KINDS}
          onChange={(k) => {
            setKind(k)
            // Keep the root; spell it as that kind's key list does (C# minor, Db major).
            const list = k === 'minor' ? MINOR_KEYS : MAJOR_KEYS
            setTonic(list.find((x) => Note.chroma(x) === Note.chroma(tonic))!)
          }}
        />
        <Select
          label="Root"
          value={tonic}
          options={keys.map((k) => [k, music(k)] as const)}
          onChange={setTonic}
        />
        <Select
          label="Box"
          value={box}
          options={([1, 2, 3, 4, 5] as const).map((b) => [b, `Box ${b}`] as const)}
          onChange={setBox}
        />
      </Controls>
    </Disclosure>
  )
  return <BoxDrill tonic={tonic} box={box} kind={kind} header={header} setup={setup} />
}
