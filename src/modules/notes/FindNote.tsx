import { useEffect, useState, type ReactNode } from 'react'
import { pluck } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { positions } from '../../theory/fretboard'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useListen } from '../../ui/useListen'
import { Readout, Verdict } from '../../ui/Verdict'
import { useDrill } from '../triads/useDrill'

const NATURALS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
/** The other five by both their names: with no key in play, neither is the right one. */
const SIGNED = ['C#', 'Db', 'D#', 'Eb', 'F#', 'Gb', 'G#', 'Ab', 'A#', 'Bb']
/** The target the research and the SPEC aim for: name to finger in under 2 seconds. */
const TARGET_MS = 2000

type Where = 'string' | 'anywhere'
interface Prompt {
  note: string
  /** null = any string. */
  string: number | null
}

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
/** A natural first, then a sharp or flat every other time (`last`: the note before). */
const randomPrompt = (where: Where, strings: number, last?: string): Prompt => ({
  note: pick(last?.length === 1 ? SIGNED : NATURALS),
  string: where === 'string' ? 1 + Math.floor(Math.random() * strings) : null,
})
const seconds = (ms: number) => (Math.max(0, ms) / 1000).toFixed(1)

/** performance.now(), ticking every 100 ms while `running`; it holds still when stopped. */
function useNow(running: boolean) {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(performance.now()), 100)
    return () => clearInterval(t)
  }, [running])
  return now
}

/** The Find the note page: the drill, with where to find the notes folded below it. */
export function FindNote() {
  const [where, setWhere] = useState<Where>('string')
  return (
    <FindNoteDrill
      // A new place starts a new run of prompts.
      key={where}
      where={where}
      setup={
        <Disclosure summary={where === 'string' ? 'on one string' : 'anywhere'}>
          <Segmented
            label="Where"
            value={where}
            options={[
              ['string', 'On one string'],
              ['anywhere', 'Anywhere'],
            ]}
            onChange={setWhere}
          />
        </Disclosure>
      }
    />
  )
}

/**
 * Timed drill: find a named note on one string (or anywhere) in the first 12 frets above the capo. Used by the
 * page, unit 1.1, Today's re-entry check and the review's fret cards (`card`: this note only, then hand over).
 * shortcut: the mic hears pitch, not strings, so the same pitch on another string also passes.
 */
export function FindNoteDrill({
  where = 'string',
  card,
  header,
  targetMs = TARGET_MS,
  setup,
}: {
  where?: Where
  card?: Prompt & { onNext: (ok: boolean) => void }
  /** Above the drill, in place of its own tally (a check keeps count). */
  header?: ReactNode
  targetMs?: number
  /** The page's settings, folded below the drill. */
  setup?: ReactNode
}) {
  const neck = useNeck()
  const [p, setP] = useState(() => card ?? randomPrompt(where, neck.tuning.strings.length))
  const [start, setStart] = useState(() => performance.now())
  const answer = positions([{ note: p.note, degree: '1' }], neck).filter(
    (n) => n.fret <= neck.capo + 12 && (p.string === null || n.string === p.string),
  )
  const name = p.string === null ? `${p.note} anywhere` : `${p.note} on string ${p.string}`
  const drill = useDrill(
    (ok) => {
      if (card) return card.onNext(ok)
      setP(randomPrompt(where, neck.tuning.strings.length, p.note))
      setStart(performance.now())
    },
    () => answer[0] && pluck(answer[0].midi),
    { exercise: 'notes-find', item: name },
  )
  // Effects re-run when Today's pause shows the drill again: an open item's clock restarts (on the first frame
  // shown), so the pause isn't timed.
  useEffect(() => {
    if (drill.revealed) return
    const f = requestAnimationFrame(() => setStart(performance.now()))
    return () => cancelAnimationFrame(f)
  }, [drill.revealed])
  // Each pitch once: one sounding of it answers the prompt. No degree: with no key, a wrong note is named with
  // sharps or flats as the one asked for is.
  const pitches = [...new Map(answer.map((n) => [n.midi, [{ note: n.note, midi: n.midi }]])).values()]
  const listen = useListen(pitches, drill.turn, (cents) =>
    drill.pass({ cents, ms: performance.now() - start }),
  )
  const now = useNow(!drill.revealed)
  const ms = drill.micPass?.ms ?? now - start
  const frets = answer
    .map((n) => `${n.fret - neck.capo}${p.string === null ? ` (string ${n.string})` : ''}`)
    .join(', ')
  const { score, week } = drill
  const tally = [
    score.right + score.missed > 0 && `${score.right} of ${score.right + score.missed} right`,
    week && week.total > 0 && `last 7 days ${week.right} of ${week.total}`,
  ]
    .filter(Boolean)
    .join(' · ')

  // A check without the mic isn't timed: a clock would say it is.
  const untimed = !!header && !listen.listening
  return (
    <Page
      title="Find the note"
      board={
        <Fretboard
          notes={drill.revealed ? answer : []}
          rings={answer.filter((n) => listen.got.includes(n.midi))}
          window={[neck.capo, neck.capo + 12]}
          reveal
          asked={p.string ?? undefined}
          labels="notes"
          label={drill.revealed ? `Answer: ${name}` : `Find ${name}`}
        />
      }
    >
      {header}
      <section aria-label="Drill" className="flex flex-col gap-5">
        <p className="text-display font-extrabold" aria-live="polite">
          {music(p.note)} · {p.string === null ? 'anywhere' : `string ${p.string}`}
        </p>
        <div className={untimed ? 'hidden' : undefined}>
          <div
            role="progressbar"
            aria-label={`Time, aiming for under ${targetMs / 1000} seconds`}
            aria-valuemin={0}
            aria-valuemax={targetMs / 1000}
            aria-valuenow={Math.min(targetMs, Math.max(0, ms)) / 1000}
            className="relative h-3 border-b border-line"
          >
            <span
              className="absolute bottom-0 left-0 h-[3px] bg-ink"
              style={{ width: `${Math.min(1, Math.max(0, ms) / targetMs) * 100}%` }}
            />
            <span className="absolute right-0 bottom-0 h-3 w-px bg-ink" />
          </div>
          {/* The time has a line of its own: beside the prompt, a sharp or a tenth second would wrap it. */}
          <div className="mt-2 flex items-baseline justify-between">
            <Readout value={seconds(ms)} unit="s" size="md" />
            <span className="text-sm text-muted">target {targetMs / 1000} s</span>
          </div>
        </div>
        {/* The buttons stay put; the answer and what the mic hears appear under them. */}
        <Actions>
          {drill.revealed ? (
            <Button size="lg" kbd="ArrowLeft" onClick={() => drill.mark(false)}>
              Missed
            </Button>
          ) : (
            <Button size="lg" kbd="ArrowLeft" onClick={drill.reveal}>
              Show answer
            </Button>
          )}
          <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => drill.mark(true)}>
            Got it
          </Button>
        </Actions>
        <div className="min-h-7" role="status">
          {drill.micPass ? (
            <Verdict kind="pass" title="Heard it" detail={`${seconds(ms)} s · fret ${frets}`} />
          ) : drill.revealed ? (
            <Verdict kind="info" title={answer.length === 1 ? `Fret ${frets}` : `Frets ${frets}`} />
          ) : listen.listening ? (
            listen.message ? (
              <Verdict kind="unsure" title={listen.message} />
            ) : (
              <Verdict
                kind="info"
                title="Listening…"
                detail={`play it as soon as you find it, under ${targetMs / 1000} seconds`}
              />
            )
          ) : (
            <p className="text-lg text-muted">Find it on your guitar, then show the answer.</p>
          )}
        </div>
        {tally && !header && <p className="text-base text-muted first-letter:uppercase">{tally}</p>}
      </section>
      <MicOff>With the mic on, it hears the note and times you.</MicOff>
      {setup}
    </Page>
  )
}
