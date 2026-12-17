import { useEffect, useRef, useState, type ReactNode } from 'react'
import { startDrone } from '../../audio/drone'
import { useMic } from '../../audio/mic'
import { saveAttempt } from '../../data/db'
import { Fretboard } from '../../fretboard/Fretboard'
import { degreeOf, homeMidi, snapToScale } from '../../theory/ear'
import { placePhrase } from '../../theory/fretboard'
import { SCALES } from '../../theory/scales'
import type { FretNote, Key } from '../../theory/types'
import { Select, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { gateAbove, measureFloor, useEarListen, type Gate } from './listen'
import { useEar } from './store'

type Step = 'idle' | 'sing' | 'play' | 'result'
const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
/** Silence that ends a sung phrase. */
const PHRASE_END = 1.5

/** What a sung pitch is in the key: as sung (nearest semitone) or snapped to the scale. */
function label(key: Key, pitch: number, snap: boolean) {
  if (snap) return snapToScale(key, pitch)
  const midi = Math.round(pitch)
  return { ...degreeOf(key.tonic, midi), midi }
}

const sign = (x: number) => Math.sign(x)

/** Sing a phrase and see it on the neck as degrees, then play it back. */
export function SingTab({ keyOf, header }: { keyOf: Key; header: ReactNode }) {
  const neck = useNeck()
  const mic = useMic((m) => m.status === 'on')
  const e = useEar()
  const [step, setStep] = useState<Step>('idle')
  const [gate, setGate] = useState<Gate>({ level: 0, quiet: Infinity })
  const [sung, setSung] = useState<number[]>([])
  const [played, setPlayed] = useState<number[]>([])
  /** Audio-clock time of the latest hop, and of the latest hop with a sung note. */
  const tick = useRef(0)
  const lastVoice = useRef(0)
  useEffect(
    () => (e.singDrone ? startDrone(homeMidi(keyOf.tonic) - 12) : undefined),
    [keyOf.tonic, e.singDrone],
  )

  const notes = sung.map((p) => label(keyOf, p, e.snap))
  const scale = SCALES[keyOf.mode === 'major' ? 'major' : 'natural-minor'].formula
  const from = neck.capo + e.singFrom
  const cells = placePhrase(
    notes.map((n) => n.midi),
    [from, from + 4],
    neck,
  )
  const board: FretNote[] = cells.flatMap((c, i) =>
    c ? [{ ...c, note: notes[i]!.note, degree: notes[i]!.degree }] : [],
  )
  const outside = board.filter((n) => !scale.includes(n.degree))

  const start = async () => {
    setSung([])
    setPlayed([])
    const level = gateAbove(await measureFloor())
    setGate({ level, quiet: 0 })
    setStep('sing')
  }
  const finish = (got: number[]) => {
    setStep('result')
    const right = got.filter((m, i) => notes[i] && (((m - notes[i]!.midi) % 12) + 12) % 12 === 0).length
    saveAttempt({
      exercise: 'ear-sing-play',
      item: notes.map((n) => n.degree).join(' '),
      // The mic can pass an answer, never fail it.
      result: right === notes.length && got.length === notes.length ? 'pass' : 'unsure',
      source: 'mic',
    }).catch((err) => console.warn('Could not save the attempt', err))
  }
  useEarListen(step === 'sing' || step === 'play', gate, {
    onSung: (s) => {
      if (step !== 'sing') return
      lastVoice.current = tick.current
      if (s.new) setSung((xs) => [...xs, s.midi + s.cents / 100])
    },
    onPlayed: (n) => {
      if (step !== 'play') return
      const got = [...played, n.midi]
      setPlayed(got)
      if (got.length >= notes.length) finish(got)
    },
    onTick: (t) => {
      tick.current = t
      if (step === 'sing' && sung.length && t - lastVoice.current > PHRASE_END) setStep('play')
    },
  })
  const go = () => {
    if (step === 'idle' || step === 'result') void start()
    else if (step === 'sing') setStep(sung.length ? 'play' : 'idle')
    else finish(played)
  }
  useKeys({ ' ': go, ArrowRight: go })

  const right = played.filter((m, i) => notes[i] && (((m - notes[i]!.midi) % 12) + 12) % 12 === 0).length
  const contour = notes.every(
    (n, i) =>
      i === 0 ||
      played[i] === undefined ||
      sign(n.midi - notes[i - 1]!.midi) === sign(played[i]! - played[i - 1]!),
  )
  const hidden = e.hideNeck && step !== 'result'
  return (
    <Page
      title="Ear"
      board={
        <Fretboard
          notes={hidden ? [] : board}
          rings={hidden ? [] : outside}
          window={[from, from + 4]}
          label={
            hidden
              ? 'Hidden until you have played it'
              : `Sung phrase: ${notes.map((n) => n.degree).join(' ')}`
          }
        />
      }
    >
      {header}
      <Controls>
        <Select
          label="Position"
          value={e.singFrom}
          options={Array.from(
            { length: neck.frets - neck.capo - 3 },
            (_, f) => [f, `Frets ${f}–${f + 4}`] as const,
          )}
          onChange={(singFrom) => e.set({ singFrom })}
        />
        <div className="flex flex-col gap-2">
          <Toggle label="Snap to the scale" checked={e.snap} onChange={(snap) => e.set({ snap })} />
          <Toggle
            label="Hide the neck until I've played it"
            checked={e.hideNeck}
            onChange={(hideNeck) => e.set({ hideNeck })}
          />
          <Toggle
            label={`Drone on ${keyOf.tonic}`}
            checked={e.singDrone}
            onChange={(singDrone) => e.set({ singDrone })}
          />
        </div>
      </Controls>
      <section
        aria-label="Sing to fret"
        className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5"
      >
        <p className="text-2xl font-semibold" aria-live="polite">
          {!mic
            ? 'Turn the mic on (top right) to sing a phrase.'
            : {
                idle: 'Press Space, then sing or hum a short phrase.',
                sing: sung.length
                  ? 'Keep going, or stop for a moment to finish.'
                  : 'Listening… sing a phrase.',
                play: `Now play it on the guitar (${played.length} of ${notes.length}).`,
                result: `${right} of ${notes.length} notes · contour ${contour ? 'matches' : 'differs'}`,
              }[step]}
        </p>
        <ol aria-label="Sung notes" className="flex min-h-14 flex-wrap gap-2">
          {notes.map((n, i) => (
            <li
              key={i}
              className={`flex flex-col items-center rounded-md border px-3 py-1 ${scale.includes(n.degree) ? 'border-line' : 'border-dashed border-accent'}`}
            >
              <span className="text-2xl font-semibold tabular-nums">{hidden ? '?' : n.degree}</span>
              <span className="text-sm text-muted">{hidden ? '' : n.note}</span>
              {step !== 'sing' && played[i] !== undefined && (
                <span className="text-sm">{(((played[i]! - n.midi) % 12) + 12) % 12 === 0 ? '✓' : '✗'}</span>
              )}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={button}
            disabled={!mic}
            onClick={() => (step === 'sing' ? setStep(sung.length ? 'play' : 'idle') : void start())}
          >
            {step === 'sing' ? 'Done singing (Space or →)' : 'Sing a phrase (Space or →)'}
          </button>
          {step === 'play' && (
            <button type="button" className={button} onClick={() => finish(played)}>
              Done playing (Space or →)
            </button>
          )}
        </div>
      </section>
    </Page>
  )
}
