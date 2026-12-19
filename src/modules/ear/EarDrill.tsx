import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import type { SungState } from '../../audio/dsp/sung'
import { IN_TUNE_CENTS } from '../../audio/check'
import { useMic } from '../../audio/mic'
import { persistStorage, saveAttempt, type Attempt } from '../../data/db'
import { Fretboard } from '../../fretboard/Fretboard'
import type { FretNote } from '../../theory/types'
import { Actions, Button, Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Stepper } from '../../ui/Engraving'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
import { usePedal } from '../today/running'
import { CentsMeter } from './CentsMeter'
import { gateAbove, measureFloor, pcDistance, useEarListen, type Gate } from './listen'

/** One prompt: what to hear, the right name for it, and the pitch to sing and play. */
export interface EarItem {
  /** Saved with the attempts, e.g. '5 in G'. */
  item: string
  answers: { id: string; label: string; key?: string }[]
  answer: string
  target: { note: string; midi: number }
  /** Play the prompt now; returns the audio-clock time it ends. */
  play: () => number
  neck: FretNote[]
  /** The answer in words, e.g. '5 (D)'. */
  reveal: string
}

type Step = 'name' | 'sing' | 'play' | 'done'
const STEPS = ['Name', 'Sing', 'Play']
const ORDER: Step[] = ['name', 'sing', 'play', 'done']
const SILENT: Gate = { level: 0, quiet: Infinity }
type Said = { kind: 'pass' | 'miss' | 'unsure' | 'info'; title: string; detail?: string }
/** Right and tried, per step, this session. */
type Tally = Record<'named' | 'sung' | 'played', [number, number]>
const NO_TALLY: Tally = { named: [0, 0], sung: [0, 0], played: [0, 0] }

const off = (cents: number) =>
  Math.round(cents) === 0 ? 'in tune' : `${Math.abs(Math.round(cents))}¢ ${cents < 0 ? 'flat' : 'sharp'}`
const heard = (midi: number, expected: string) =>
  `Heard ${music(Note.fromMidiSharps(midi))}, expected ${music(Note.pitchClass(expected))}`

let persistAsked = false
function save(a: Omit<Attempt, 'id' | 'time'>) {
  saveAttempt(a).catch((e) => console.warn('Could not save the attempt', e))
  if (!persistAsked) void persistStorage().catch(() => {})
  persistAsked = true
}

/**
 * Hear it, name it, sing it, play it, then see it. The mic passes the sing and play steps (never fails them);
 * → passes a step yourself, ← marks it missed. Space plays the prompt, and moves on once the answer shows. On a
 * 2-button pedal: at the name step → plays the prompt (again) and ← is "not sure"; once done, → moves on.
 */
export function EarDrill(props: {
  title: string
  exercise: string
  make: () => EarItem
  header?: ReactNode
  /** Settings, folded under the drill; `summary` says what they are set to. */
  options?: ReactNode
  summary?: string
  /** One item only (a review card): play it on mount, and hand over when done (named right or not). */
  onNext?: (named: boolean) => void
}) {
  const { title, exercise, make, header, options, summary, onNext } = props
  const mic = useMic((m) => m.status === 'on')
  const [item, setItem] = useState(make)
  const [step, setStep] = useState<Step>('name')
  const [named, setNamed] = useState<string | null>(null)
  const [gate, setGate] = useState(SILENT)
  const [cents, setCents] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  /** What happened at the last step, and which steps of this item passed. */
  const [said, setSaid] = useState<Said | null>(null)
  const [passed, setPassed] = useState<string[]>([])
  const [items, setItems] = useState(0)
  const [tally, setTally] = useState(NO_TALLY)
  const shown = useRef<number | null>(null)
  // Mic handlers run every hop, before React re-renders: grade each step once.
  const graded = useRef('')
  const once = (s: Step) => {
    const key = `${items}:${s}`
    if (graded.current === key) return false
    graded.current = key
    return true
  }
  const raf = useRef(0)
  /** False while hidden (Today's pause) or gone: a prompt still waiting on the mic's floor stays silent. */
  const shownNow = useRef(false)
  useEffect(() => {
    shownNow.current = true
    return () => {
      shownNow.current = false
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [])

  const label = music(item.answers.find((a) => a.id === item.answer)!.label)
  const playPrompt = async (it: EarItem) => {
    const level = gateAbove(await measureFloor())
    if (!shownNow.current) return
    setGate({ level, quiet: it.play() + 0.15 })
  }
  const advance = (s: Step) => {
    setStep(s)
    setCents(null)
    setMessage('')
  }
  const count = (k: keyof Tally, ok: boolean) =>
    setTally((t) => ({ ...t, [k]: [t[k][0] + (ok ? 1 : 0), t[k][1] + 1] }))
  const name = (id: string) => {
    if (step !== 'name' || !once('name')) return
    const right = id === item.answer
    save({ exercise: `${exercise}-name`, item: item.item, result: right ? 'pass' : 'miss', source: 'answer' })
    count('named', right)
    if (right) setPassed(['named'])
    const said = item.answers.find((a) => a.id === id)?.label
    setSaid(
      right
        ? { kind: 'pass', title: `Right: ${label}` }
        : said
          ? { kind: 'miss', title: `It was ${label}`, detail: `you said ${music(said)}` }
          : { kind: 'info', title: `It was ${label}` },
    )
    setNamed(id)
    advance('sing')
  }
  const grade = (ok: boolean, source: 'mic' | 'self', c?: number) => {
    if ((step !== 'sing' && step !== 'play') || !once(step)) return
    save({
      exercise: `${exercise}-${step}`,
      item: item.item,
      result: ok ? 'pass' : 'miss',
      source,
      ...(c !== undefined && { cents: Math.round(c) }),
    })
    count(step === 'sing' ? 'sung' : 'played', ok)
    if (ok) setPassed((p) => [...p, step === 'sing' ? 'sung' : 'played'])
    setSaid(
      !ok
        ? { kind: 'miss', title: 'Missed' }
        : source === 'mic'
          ? { kind: 'pass', title: 'Heard it', detail: c === undefined ? undefined : off(c) }
          : { kind: 'pass', title: 'Got it' },
    )
    advance(step === 'sing' ? 'play' : 'done')
  }
  const next = () => {
    if (onNext) return onNext(named === item.answer)
    const it = make()
    setItem(it)
    setNamed(null)
    setSaid(null)
    setPassed([])
    setItems((n) => n + 1)
    setGate(SILENT)
    advance('name')
    void playPrompt(it)
  }

  const first = useRef(item)
  useEffect(() => {
    if (onNext) void playPrompt(first.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [])

  const dist = (pitch: number) => pcDistance(pitch, item.target.midi)
  useEarListen(step === 'sing' || step === 'play', gate, {
    onSung: (s: SungState) => {
      if (step !== 'sing') return
      const d = dist(s.midi + s.cents / 100)
      shown.current = Math.abs(d) < 0.5 ? d * 100 : null
      raf.current ||= requestAnimationFrame(() => {
        raf.current = 0
        setCents(shown.current)
        setMessage(shown.current === null ? heard(s.midi, item.target.note) : '')
      })
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) grade(true, 'mic', d * 100)
    },
    onPlayed: (n) => {
      if (step !== 'play') return
      const d = dist(n.midi + n.cents / 100)
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) return grade(true, 'mic', d * 100)
      setMessage(Math.abs(d) < 0.5 ? `Right note, ${off(d * 100)}` : heard(n.midi, item.target.note))
    },
  })

  useKeys({
    ' ': () => (step === 'done' ? next() : void playPrompt(item)),
    ArrowRight: () =>
      step === 'done' ? next() : step === 'name' ? void playPrompt(item) : grade(true, 'self'),
    ArrowLeft: () => (step === 'name' ? name('') : step === 'done' ? undefined : grade(false, 'self')),
    ...Object.fromEntries(item.answers.filter((a) => a.key).map((a) => [a.key!, () => name(a.id)])),
  })

  const started = items > 0 || gate !== SILENT
  usePedal(
    step === 'name' ? 'Not sure' : step === 'done' ? undefined : 'Missed',
    step === 'name' ? (started ? 'Play again' : 'Play it') : step === 'done' ? 'Next' : 'Got it',
  )
  const listening = mic && (step === 'sing' || step === 'play')
  const cols = item.answers.length <= 7 ? item.answers.length : Math.ceil(item.answers.length / 2)
  const tallyText = (['named', 'sung', 'played'] as const)
    .filter((k) => tally[k][1] > 0)
    .map((k) => `${k} ${tally[k][0]} of ${tally[k][1]}`)
    .join(' · ')
  const prompt = { name: 'Name it', sing: 'Sing it', play: 'Play it', done: label }[step]
  const hint = {
    name: started ? 'Listen, then pick the answer.' : 'Play it, then pick the answer.',
    sing: mic ? 'Any octave counts.' : 'Sing it, then grade yourself.',
    play: mic ? 'Any octave counts.' : 'Play it, then grade yourself.',
    done: music(item.reveal),
  }[step]
  const result: Said | null =
    step === 'done'
      ? {
          kind: passed.length === 3 ? 'pass' : 'info',
          title: `${passed.length} of 3 steps`,
          detail: passed.length ? passed.join(', ') : 'the next one is a fresh start',
        }
      : said

  return (
    <Page
      title={title}
      board={
        <Fretboard
          notes={step === 'done' ? item.neck : []}
          label={step === 'done' ? `Answer: ${item.reveal}` : 'Hidden until you have answered'}
        />
      }
    >
      {header}
      <section aria-label="Drill" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Stepper steps={STEPS} current={ORDER.indexOf(step)} label="Steps" />
          {tallyText && <p className="text-base text-muted first-letter:uppercase">{tallyText}</p>}
        </div>
        <div className="flex flex-col gap-3">
          <div className="min-h-7" role="status">
            {result && <Verdict {...result} />}
          </div>
          <div className="flex flex-col gap-2" aria-live="polite">
            <p className="text-display font-extrabold">{prompt}</p>
            <p className="text-lg text-muted">{hint}</p>
          </div>
        </div>
        {step === 'name' && (
          <div
            role="group"
            aria-label="Name it"
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 5rem))` }}
          >
            {item.answers.map((a) => (
              <Chip key={a.id} className="h-14 text-2xl font-extrabold" onClick={() => name(a.id)}>
                {music(a.label)}
                {a.key && <span className="sr-only"> (key {a.key})</span>}
              </Chip>
            ))}
          </div>
        )}
        {listening && step === 'sing' && <CentsMeter cents={cents} idle="Your pitch" />}
        {listening && (
          <div className="min-h-7" role="status">
            {message ? <Verdict kind="unsure" title={message} /> : <Verdict kind="info" title="Listening…" />}
          </div>
        )}
        <Actions>
          {step === 'name' && (
            <>
              <Button size="lg" kbd="ArrowLeft" onClick={() => name('')}>
                Not sure
              </Button>
              <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => void playPrompt(item)}>
                {started ? 'Play again' : 'Play it'}
              </Button>
            </>
          )}
          {(step === 'sing' || step === 'play') && (
            <>
              <Button size="lg" kbd="ArrowLeft" onClick={() => grade(false, 'self')}>
                Missed
              </Button>
              <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => grade(true, 'self')}>
                Got it
              </Button>
              <Button
                variant="ghost"
                kbd=" "
                className="phone:col-span-2"
                onClick={() => void playPrompt(item)}
              >
                Play the prompt again
              </Button>
            </>
          )}
          {step === 'done' && (
            <Button variant="primary" size="lg" kbd="ArrowRight" className="phone:col-start-2" onClick={next}>
              Next
            </Button>
          )}
        </Actions>
      </section>
      <MicOff>With the mic on, it hears you sing and play, and passes those steps for you.</MicOff>
      {options && <Disclosure summary={summary}>{options}</Disclosure>}
    </Page>
  )
}
