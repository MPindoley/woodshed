import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import type { SungState } from '../../audio/dsp/sung'
import { IN_TUNE_CENTS } from '../../audio/check'
import { useMic } from '../../audio/mic'
import { persistStorage, saveAttempt, type Attempt } from '../../data/db'
import { Fretboard } from '../../fretboard/Fretboard'
import type { FretNote } from '../../theory/types'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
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
const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
const SILENT: Gate = { level: 0, quiet: Infinity }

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
  /** One item only (a review card): play it on mount, and hand over when done (named right or not). */
  onNext?: (named: boolean) => void
}) {
  const { title, exercise, make, header, onNext } = props
  const mic = useMic((m) => m.status === 'on')
  const [item, setItem] = useState(make)
  const [step, setStep] = useState<Step>('name')
  const [named, setNamed] = useState<string | null>(null)
  const [gate, setGate] = useState(SILENT)
  const [cents, setCents] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [score, setScore] = useState({ items: 0, named: 0, sung: 0, played: 0 })
  const shown = useRef<number | null>(null)
  // Mic handlers run every hop, before React re-renders: grade each step once.
  const graded = useRef('')
  const once = (s: Step) => {
    const key = `${score.items}:${s}`
    if (graded.current === key) return false
    graded.current = key
    return true
  }
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const playPrompt = async (it: EarItem) => {
    const level = gateAbove(await measureFloor())
    setGate({ level, quiet: it.play() + 0.15 })
  }
  const advance = (s: Step) => {
    setStep(s)
    setCents(null)
    setMessage('')
  }
  const name = (id: string) => {
    if (step !== 'name' || !once('name')) return
    const right = id === item.answer
    save({ exercise: `${exercise}-name`, item: item.item, result: right ? 'pass' : 'miss', source: 'answer' })
    setScore((s) => ({ ...s, named: s.named + (right ? 1 : 0) }))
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
    if (ok) setScore((s) => (step === 'sing' ? { ...s, sung: s.sung + 1 } : { ...s, played: s.played + 1 }))
    advance(step === 'sing' ? 'play' : 'done')
  }
  const next = () => {
    if (onNext) return onNext(named === item.answer)
    const it = make()
    setItem(it)
    setNamed(null)
    setScore((s) => ({ ...s, items: s.items + 1 }))
    setGate(SILENT)
    advance('name')
    void playPrompt(it)
  }

  const first = useRef(item)
  useEffect(() => {
    if (onNext) void playPrompt(first.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [])

  const off = (heard: number) => pcDistance(heard, item.target.midi)
  useEarListen(step === 'sing' || step === 'play', gate, {
    onSung: (s: SungState) => {
      if (step !== 'sing') return
      const d = off(s.midi + s.cents / 100)
      shown.current = Math.abs(d) < 0.5 ? d * 100 : null
      raf.current ||= requestAnimationFrame(() => {
        raf.current = 0
        setCents(shown.current)
        setMessage(shown.current === null ? `Heard ${Note.fromMidiSharps(s.midi)}` : '')
      })
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) grade(true, 'mic', d * 100)
    },
    onPlayed: (n) => {
      if (step !== 'play') return
      const d = off(n.midi + n.cents / 100)
      if (Math.abs(d * 100) <= IN_TUNE_CENTS) return grade(true, 'mic', d * 100)
      setMessage(
        Math.abs(d) < 0.5
          ? `Right note, ${Math.round(Math.abs(d * 100))}¢ ${d < 0 ? 'flat' : 'sharp'}`
          : `Heard ${Note.fromMidiSharps(n.midi)}`,
      )
    },
  })

  useKeys({
    ' ': () => (step === 'done' ? next() : void playPrompt(item)),
    ArrowRight: () =>
      step === 'done' ? next() : step === 'name' ? void playPrompt(item) : grade(true, 'self'),
    ArrowLeft: () => (step === 'name' ? name('') : step === 'done' ? undefined : grade(false, 'self')),
    ...Object.fromEntries(item.answers.filter((a) => a.key).map((a) => [a.key!, () => name(a.id)])),
  })

  const label = item.answers.find((a) => a.id === item.answer)!.label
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
      <section aria-label="Drill" className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={button} onClick={() => void playPrompt(item)}>
            {score.items === 0 && gate === SILENT ? 'Play the first one' : 'Play again'} (Space or →)
          </button>
          <span className="ml-auto text-lg tabular-nums text-muted">
            {score.items} done · named {score.named} · sung {score.sung} · played {score.played}
          </span>
        </div>
        {step === 'name' ? (
          <div role="group" aria-label="Name it" className="flex flex-col gap-2">
            <p className="text-2xl font-semibold">Name it</p>
            <div className="flex flex-wrap gap-2">
              {item.answers.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`${button} min-w-14 text-lg`}
                  onClick={() => name(a.id)}
                >
                  {a.label}
                  {a.key && <span className="sr-only"> (key {a.key})</span>}
                </button>
              ))}
              <button type="button" className={button} onClick={() => name('')}>
                Not sure (←)
              </button>
            </div>
          </div>
        ) : (
          <p className="text-2xl" aria-live="polite">
            {named === item.answer ? `Right: ${label}` : `It was ${label}`}
            {named && named !== item.answer && (
              <span className="text-muted">
                {' '}
                (you said {item.answers.find((a) => a.id === named)?.label})
              </span>
            )}
          </p>
        )}
        {(step === 'sing' || step === 'play') && (
          <div className="flex flex-col gap-2">
            <p className="text-2xl font-semibold">{step === 'sing' ? 'Sing it' : 'Play it on the guitar'}</p>
            {step === 'sing' && mic && <CentsMeter cents={cents} idle="Listening…" />}
            <p className="min-h-7 text-lg" aria-live="polite">
              {mic
                ? message || (step === 'play' ? 'Listening… any octave counts.' : '')
                : 'Mic off: grade yourself.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => grade(true, 'self')}>
                Got it (→)
              </button>
              <button type="button" className={button} onClick={() => grade(false, 'self')}>
                Missed (←)
              </button>
            </div>
          </div>
        )}
        {step === 'done' && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-2xl font-semibold">{item.reveal}</p>
            <button type="button" className={button} onClick={next}>
              Next (Space or →)
            </button>
          </div>
        )}
      </section>
    </Page>
  )
}
