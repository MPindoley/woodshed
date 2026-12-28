import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { SungState } from '../../audio/dsp/sung'
import { IN_TUNE_CENTS, heardName } from '../../audio/check'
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
  /** Which note of the prompt the target is, when it has two. */
  asks?: string
  /** Play the prompt now; returns the audio-clock time it ends. */
  play: () => number
  neck: FretNote[]
  /** The answer in words, e.g. '5 (D)'. */
  reveal: string
}

type Step = 'name' | 'sing' | 'play' | 'done'
const STEPS = ['Name', 'Sing', 'Play']
const DID = ['named', 'sung', 'played'] as const
const ORDER: Step[] = ['name', 'sing', 'play', 'done']
const SILENT: Gate = { level: 0, quiet: Infinity }
type Said = { kind: 'pass' | 'miss' | 'unsure' | 'info'; title: string; detail?: string }
/** Right and tried, per step, this session. */
type Tally = Record<(typeof DID)[number], [number, number]>
const NO_TALLY: Tally = { named: [0, 0], sung: [0, 0], played: [0, 0] }

const off = (cents: number) =>
  Math.round(cents) === 0 ? 'in tune' : `${Math.abs(Math.round(cents))}¢ ${cents < 0 ? 'flat' : 'sharp'}`
const heard = (midi: number, { neck, target }: EarItem) =>
  music(`Heard ${heardName(midi, neck)}, expected ${target.note}`)

let persistAsked = false
function save(a: Omit<Attempt, 'id' | 'time'>) {
  saveAttempt(a).catch((e) => console.warn('Could not save the attempt', e))
  if (!persistAsked) void persistStorage().catch(() => {})
  persistAsked = true
}

/**
 * Hear it, name it, sing it, play it, then see it. The mic passes the sing and play steps (never fails them);
 * → passes a step yourself, ← marks it missed. Nothing can be answered before the prompt has sounded: until then → and
 * ← both play it. At the name step → plays it again and ← shows the name, saving nothing; then → is "I had it" and ←
 * "Missed", so a 2-button pedal can answer it too. Space plays the prompt, and moves on once all three steps are done,
 * as → does.
 */
export function EarDrill(props: {
  title: string
  exercise: string
  /** The first instruction, until the first prompt plays. */
  intro: string
  /** A new item; `last` is the answer of the one before it, never asked again at once. */
  make: (last?: string) => EarItem
  header?: ReactNode
  /** Settings, folded under the drill; `summary` says what they are set to. */
  options?: ReactNode
  summary?: string
  /** Stop after the name: one answer an item, to get through many (a check). */
  nameOnly?: boolean
  /**
   * → at the end of the item hands over here (named right or not) instead of making a new one. There from the start (a
   * review card), the item also plays on mount.
   */
  onNext?: (named: boolean) => void
}) {
  const { title, exercise, intro, make, header, options, summary, nameOnly, onNext } = props
  const mic = useMic((m) => m.status === 'on')
  const [item, setItem] = useState(() => make())
  const [step, setStep] = useState<Step>('name')
  /** The name was shown before it was picked: the player says whether they had it. */
  const [revealed, setRevealed] = useState(false)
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
  const asking = step === 'name' && !revealed
  /** This item's prompt has played (or begun to). */
  const sounded = gate !== SILENT
  const started = items > 0 || sounded
  const playPrompt = async (it: EarItem) => {
    const level = gateAbove(await measureFloor())
    if (!shownNow.current) return
    setGate({ level, quiet: it.play() + 0.15 })
  }
  const advance = (s: Step) => {
    setStep(s)
    setRevealed(false)
    setCents(null)
    setMessage('')
  }
  const count = (k: keyof Tally, ok: boolean) =>
    setTally((t) => ({ ...t, [k]: [t[k][0] + (ok ? 1 : 0), t[k][1] + 1] }))
  const grade = (ok: boolean, source: Attempt['source'], said: Said, c?: number) => {
    if (step === 'done' || !once(step)) return
    const did = DID[ORDER.indexOf(step)]!
    save({
      exercise: `${exercise}-${step}`,
      item: item.item,
      result: ok ? 'pass' : 'miss',
      source,
      ...(c !== undefined && { cents: Math.round(c) }),
    })
    count(did, ok)
    if (ok) setPassed((p) => [...p, did])
    setSaid(said)
    advance(nameOnly ? 'done' : ORDER[ORDER.indexOf(step) + 1]!)
  }
  /** Named by a tap or a typed key. */
  const name = (id: string) => {
    if (!asking || !sounded) return
    const right = id === item.answer
    const said = music(item.answers.find((a) => a.id === id)!.label)
    grade(
      right,
      'answer',
      right
        ? { kind: 'pass', title: `Right: ${label}` }
        : { kind: 'miss', title: `It was ${label}`, detail: `you said ${said}` },
    )
  }
  const self = (ok: boolean) => {
    const what = step === 'name' ? `: ${label}` : ''
    grade(
      ok,
      'self',
      ok ? { kind: 'pass', title: `Got it${what}` } : { kind: 'miss', title: `Missed${what}` },
    )
  }
  const heardIt = (c: number) => grade(true, 'mic', { kind: 'pass', title: 'Heard it', detail: off(c) }, c)
  const next = () => {
    if (onNext) return onNext(passed.includes('named'))
    const it = make(item.answer)
    setItem(it)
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
        setMessage(shown.current === null ? heard(s.midi, item) : '')
      })
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) heardIt(d * 100)
    },
    onPlayed: (n) => {
      if (step !== 'play') return
      const d = dist(n.midi + n.cents / 100)
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) return heardIt(d * 100)
      setMessage(Math.abs(d) < 0.5 ? `Right note, ${off(d * 100)}` : heard(n.midi, item))
    },
  })

  const hear = () => void playPrompt(item)
  // What the two feet (and the two buttons) do now.
  const left = asking ? 'Show answer' : step === 'done' ? undefined : 'Missed'
  const right = asking
    ? started
      ? 'Hear it again'
      : 'Hear it'
    : { name: 'I had it', sing: 'Got it', play: 'Got it', done: 'Next' }[step]
  const goLeft = () => (!asking ? self(false) : sounded ? setRevealed(true) : hear())
  const goRight = () => (asking ? hear() : step === 'done' ? next() : self(true))
  useKeys({
    ' ': () => (step === 'done' ? next() : hear()),
    ArrowRight: goRight,
    ArrowLeft: goLeft,
    ...Object.fromEntries(item.answers.filter((a) => a.key).map((a) => [a.key!, () => name(a.id)])),
  })
  usePedal(asking && !sounded ? undefined : left, right)
  const listening = mic && (step === 'sing' || step === 'play')
  const cols = item.answers.length <= 7 ? item.answers.length : Math.ceil(item.answers.length / 2)
  const words = item.answers.some((a) => a.label.length > 3)
  const tallyText = DID.filter((k) => tally[k][1] > 0)
    .map((k) => `${k} ${tally[k][0]} of ${tally[k][1]}`)
    .join(' · ')
  const prompt = { name: revealed ? label : 'Name it', sing: 'Sing it', play: 'Play it', done: label }[step]
  const ask = item.asks ?? 'it'
  const then = mic ? '. Any octave counts.' : ', then grade yourself.'
  const hint = {
    name: revealed
      ? 'Did you name it right?'
      : started
        ? 'Pick its name, or say it and show the answer.'
        : intro,
    sing: `Sing ${ask}${then}`,
    play: `Play ${ask} on the guitar${then}`,
    done: music(item.reveal),
  }[step]
  const result: Said | null =
    step === 'done' && !nameOnly
      ? {
          kind: passed.length === 3 ? 'pass' : 'info',
          title: `${passed.length} of 3 steps`,
          detail: passed.length ? passed.join(', ') : 'the next one is a fresh start',
        }
      : said

  return (
    <Page
      title={title}
      // Name only: no neck, so that on a phone the answers have its room.
      board={
        !nameOnly && (
          <Fretboard
            notes={step === 'done' ? item.neck : []}
            label={step === 'done' ? `Answer: ${item.reveal}` : 'Hidden until you have answered'}
          />
        )
      }
    >
      {header}
      <section aria-label="Drill" className="flex flex-col gap-5">
        {!nameOnly && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <Stepper
              steps={STEPS}
              current={ORDER.indexOf(step)}
              label="Steps"
              missed={DID.flatMap((d, i) => (passed.includes(d) ? [] : [i]))}
            />
            {tallyText && <p className="text-base text-muted first-letter:uppercase">{tallyText}</p>}
          </div>
        )}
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
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${words ? 7 : 5}rem))` }}
          >
            {item.answers.map((a) => (
              <Chip
                key={a.id}
                disabled={revealed || !sounded}
                state={revealed && a.id === item.answer ? 'selected' : 'idle'}
                className={`h-14 ${words ? 'px-1! text-xl' : 'text-2xl'} font-extrabold ${!sounded || (revealed && a.id !== item.answer) ? 'opacity-40' : ''}`}
                onClick={() => name(a.id)}
              >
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
          {left && (
            <Button size="lg" kbd="ArrowLeft" disabled={!sounded} onClick={goLeft}>
              {left}
            </Button>
          )}
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            className={left ? '' : 'phone:col-start-2'}
            onClick={goRight}
          >
            {right}
          </Button>
          {left && !asking && (
            <Button variant="ghost" kbd=" " className="phone:col-span-2" onClick={hear}>
              Hear it again
            </Button>
          )}
        </Actions>
      </section>
      {!nameOnly && (
        <MicOff>With the mic on, it hears you sing and play, and passes those steps for you.</MicOff>
      )}
      {options && <Disclosure summary={summary}>{options}</Disclosure>}
    </Page>
  )
}
