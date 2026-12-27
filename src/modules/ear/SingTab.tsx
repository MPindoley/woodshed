import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import { heardName } from '../../audio/check'
import { startDrone } from '../../audio/drone'
import { useMic } from '../../audio/mic'
import { saveAttempt } from '../../data/db'
import { Fretboard } from '../../fretboard/Fretboard'
import { degreeOf, homeMidi, snapToScale } from '../../theory/ear'
import { placePhrase } from '../../theory/fretboard'
import { SCALES } from '../../theory/scales'
import type { FretNote, Key } from '../../theory/types'
import { Actions, Button, Check } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Marker } from '../../ui/DegreeChip'
import { Stepper } from '../../ui/Engraving'
import { Select, Toggle } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
import { usePedal } from '../today/running'
import { gateAbove, measureFloor, useEarListen, type Gate } from './listen'
import { useEar } from './store'

type Step = 'idle' | 'sing' | 'play' | 'result'
const STEPS = ['Sing', 'Play']
const AT: Record<Step, number> = { idle: 0, sing: 0, play: 1, result: 2 }
/** Silence that ends a sung phrase. */
const PHRASE_END = 1.5

/** What a sung pitch is in the key: as sung (nearest semitone) or snapped to the scale. */
function label(key: Key, pitch: number, snap: boolean) {
  if (snap) return snapToScale(key, pitch)
  const midi = Math.round(pitch)
  return { ...degreeOf(key.tonic, midi), midi }
}

const sign = (x: number) => Math.sign(x)
const samePc = (a: number, b: number) => (((a - b) % 12) + 12) % 12 === 0

/** Sing a phrase and see it on the neck as degrees, then play it back. */
export function SingTab(props: {
  keyOf: Key
  header: ReactNode
  /** The page's own settings (the key), folded under the drill with these; `summary` names them. */
  options?: ReactNode
  summary?: string
}) {
  const { keyOf, header, options, summary } = props
  const neck = useNeck()
  const mic = useMic((m) => m.status === 'on')
  const e = useEar()
  const [step, setStep] = useState<Step>('idle')
  // Without the mic nothing hears the phrase: back to the start, which says so.
  if (!mic && (step === 'sing' || step === 'play')) setStep('idle')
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
    const level = gateAbove(await measureFloor())
    // Only now, so the last result stays up while the floor is measured.
    setSung([])
    setPlayed([])
    setGate({ level, quiet: 0 })
    setStep('sing')
  }
  const finish = (got: number[]) => {
    setStep('result')
    const right = got.filter((m, i) => notes[i] && samePc(m, notes[i]!.midi)).length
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
    if (!mic) return
    if (step === 'idle' || step === 'result') void start()
    else if (step === 'sing') setStep(sung.length ? 'play' : 'idle')
    else finish(played)
  }
  useKeys({ ' ': go, ArrowRight: go })
  const action = { idle: 'Start', sing: 'Done singing', play: 'Done playing', result: 'Sing another' }[step]
  usePedal(undefined, mic ? action : undefined)

  const right = played.filter((m, i) => notes[i] && samePc(m, notes[i]!.midi)).length
  const contour = notes.every(
    (n, i) =>
      i === 0 ||
      played[i] === undefined ||
      sign(n.midi - notes[i - 1]!.midi) === sign(played[i]! - played[i - 1]!),
  )
  const hidden = e.hideNeck && step !== 'result'
  const prompt = {
    idle: mic ? 'Sing a phrase' : 'Needs the mic',
    sing: sung.length ? 'Keep going' : 'Listening…',
    play: 'Play it back',
    result: 'Your phrase',
  }[step]
  const hint = {
    idle: mic
      ? 'Sing or hum a few notes; a pause ends the phrase.'
      : 'Sing to fret works by hearing you. Turn the mic on to start.',
    sing: sung.length ? 'Stop for a moment to finish.' : 'Sing or hum a short phrase.',
    play: `On the guitar, note by note: ${played.length} of ${notes.length}.`,
    result: mic
      ? 'Sing another, or try the same idea in a new position.'
      : 'Turn the mic on to sing another.',
  }[step]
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
      <section aria-label="Sing to fret" className="flex flex-col gap-5">
        <Stepper steps={STEPS} current={AT[step]} label="Steps" />
        <div className="min-h-7" role="status">
          {step === 'result' && (
            <Verdict
              kind={right === notes.length && played.length === notes.length ? 'pass' : 'unsure'}
              title={`${right} of ${notes.length} notes`}
              detail={played.length ? `contour ${contour ? 'matches' : 'differs'}` : 'nothing played'}
            />
          )}
        </div>
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="text-display font-extrabold">{prompt}</p>
          <p className="text-lg text-muted">{hint}</p>
        </div>
        <ol
          aria-label="Sung notes"
          className="flex min-h-20 flex-wrap gap-x-5 gap-y-3 border-y border-line py-3"
        >
          {notes.map((n, i) => {
            const out = !scale.includes(n.degree)
            const p = step === 'sing' ? undefined : played[i]
            return (
              <li key={i} className="flex min-w-12 flex-col items-center gap-0.5">
                <span className="flex items-center gap-1.5 text-3xl font-extrabold">
                  {!hidden && <Marker degree={n.degree} />}
                  {hidden ? '?' : music(n.degree)}
                </span>
                <span className="text-base text-muted">{hidden ? '' : music(n.note)}</span>
                {!hidden && out && <span className="text-sm text-muted">outside</span>}
                {p !== undefined &&
                  (samePc(p, n.midi) ? (
                    <Check className="size-4" />
                  ) : (
                    <span className="text-sm text-muted">
                      heard {music(Note.pitchClass(heardName(p, [{ note: keyOf.tonic, degree: '1' }])))}
                    </span>
                  ))}
              </li>
            )
          })}
          {!notes.length && (
            <li className="self-center text-base text-muted">The notes you sing show here.</li>
          )}
        </ol>
        <Actions>
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            className="phone:col-start-2"
            disabled={!mic}
            onClick={go}
          >
            {action}
          </Button>
        </Actions>
      </section>
      <MicOff>Sing to fret listens to your voice and then your guitar.</MicOff>
      <Disclosure
        summary={[summary, e.snap && 'snap to the scale', e.hideNeck && 'neck hidden', e.singDrone && 'drone']
          .filter(Boolean)
          .join(' · ')}
      >
        <Controls>
          {options}
          <Select
            label="Position"
            value={e.singFrom}
            options={Array.from(
              { length: neck.frets - neck.capo - 3 },
              (_, f) => [f, `Frets ${f}–${f + 4}`] as const,
            )}
            onChange={(singFrom) => e.set({ singFrom })}
          />
        </Controls>
        <div className="flex flex-col">
          <Toggle label="Snap to the scale" checked={e.snap} onChange={(snap) => e.set({ snap })} />
          <Toggle
            label="Hide the neck until I've played it"
            checked={e.hideNeck}
            onChange={(hideNeck) => e.set({ hideNeck })}
          />
          <Toggle
            label={`Drone on ${music(keyOf.tonic)}`}
            checked={e.singDrone}
            onChange={(singDrone) => e.set({ singDrone })}
          />
        </div>
      </Disclosure>
    </Page>
  )
}
