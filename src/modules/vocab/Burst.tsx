import { useMemo, useRef, useState, type ReactNode } from 'react'
import { saveAttempt } from '../../data/db'
import type { LickNote } from '../../theory/licks'
import { Actions, Button } from '../../ui/Button'
import { MicOff } from '../../ui/MicOff'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { BpmControl } from '../rhythm/parts'
import { usePedal } from '../today/running'
import { useLadder } from '../today/useAdaptive'
import type { Frame, LickStepsProps } from './LickSteps'
import { LickNeck, LickTab } from './LickTab'
import { Notation } from './Notation'
import { burstPlan, cursorAt, expectedNotes, sectionAt, targetBpm } from './plan'
import { useFollow, useLickPlayer } from './useLickPlayer'

const SECTION = { count: 'Count-in', a: 'First half', hold: 'Hold', b: 'Second half', linked: 'Whole lick' }

/**
 * Burst mode, after the slow step: the lick's two halves at tempo, each with a bar's hold after it, then linked,
 * over the click. A rep the mic follows note for note in the linked part is clean; otherwise → Got it / ← Missed.
 * Reps save as `lick-<id>-burst` with their tempo, which moves the tempo ladder toward the style's tempo.
 */
export function Burst({
  lick,
  notes,
  header,
  frame,
  tonic = lick.tonic,
  window,
  notation,
  onDone,
  where,
}: LickStepsProps & { notes: LickNote[]; header: ReactNode; frame: Frame; where: string }) {
  const perBeat = lick.perBeat ?? 4
  const exercise = `lick-${lick.id}-burst`
  const [bpm, setBpm] = useLadder(exercise, targetBpm(lick))
  const plan = useMemo(() => burstPlan(notes, perBeat), [notes, perBeat])
  const expected = useMemo(() => expectedNotes(notes), [notes])
  const player = useLickPlayer()
  const [mode, setMode] = useState<'ready' | 'demo' | 'rep' | 'grade'>('ready')
  const [rep, setRep] = useState(0)
  const [last, setLast] = useState<{ ok: boolean; mic: boolean; bpm: number } | null>(null)
  // The linked part on the audio clock (from a beat early, through the bar after), and whether the mic followed it.
  const linked = useRef({ from: Infinity, to: -Infinity, bpm: 0, heard: false })
  const f = useFollow(
    expected,
    String(rep),
    () => void (linked.current.heard = true),
    (t) => t >= linked.current.from && t <= linked.current.to,
  )

  const save = (ok: boolean, mic: boolean) => {
    const at = linked.current.bpm
    saveAttempt({
      exercise,
      item: `${lick.title}: burst`,
      result: ok ? 'pass' : 'miss',
      source: mic ? 'mic' : 'self',
      bpm: at,
    }).catch((e) => console.warn('Could not save the attempt', e))
    setLast({ ok, mic, bpm: at })
    setMode('ready')
  }
  const start = () => {
    if (!bpm) return
    const sec = 60 / bpm / perBeat
    const steps = plan.reduce((s, x) => s + x.steps, 0)
    const before = plan
      .slice(
        0,
        plan.findIndex((x) => x.kind === 'linked'),
      )
      .reduce((s, x) => s + x.steps, 0)
    setRep((r) => r + 1)
    setLast(null)
    setMode('rep')
    const t0 = player.play({
      steps,
      sec,
      perBeat,
      click: true,
      onEnd: () => (linked.current.heard ? save(true, true) : setMode('grade')),
    })
    linked.current = { from: t0 + (before - perBeat) * sec, to: t0 + steps * sec, bpm, heard: false }
  }
  const demo = () => {
    if (!bpm) return
    setMode('demo')
    const steps = Math.max(...notes.map((n) => n.at + n.dur))
    player.play({
      steps,
      sec: 60 / bpm / perBeat,
      perBeat,
      notes,
      click: true,
      onEnd: () => setMode('ready'),
    })
  }
  const stop = () => {
    player.stop()
    setMode('ready')
  }
  const act = (foot: 'left' | 'right') => {
    if (foot === 'right')
      return { ready: start, demo: start, rep: stop, grade: () => save(true, false) }[mode]()
    if (mode === 'ready') demo()
    else if (mode === 'demo') stop()
    else if (mode === 'grade') save(false, false)
  }
  useKeys({ ArrowRight: () => act('right'), ' ': () => act('right'), ArrowLeft: () => act('left') })
  usePedal(
    { ready: 'Hear it', demo: 'Stop', rep: undefined, grade: 'Missed' }[mode],
    { ready: 'Start a rep', demo: 'Start a rep', rep: 'Stop', grade: 'Got it' }[mode],
  )

  const at = mode === 'rep' && player.step !== null ? sectionAt(plan, player.step) : null
  const cursor = mode === 'rep' ? (player.step === null ? null : cursorAt(plan, player.step)) : player.step
  const content = (
    <>
      {header}
      <section aria-label="Burst mode" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-display font-extrabold" aria-live="polite">
            {at ? SECTION[at.section.kind] : 'Burst mode'}
          </p>
          <p className="text-lg text-muted">Each half at tempo, a bar’s hold, then the whole lick.</p>
        </div>
        {/* On a phone the actions come first, under the prompt and above the neck; the tab follows. */}
        <div className="flex flex-col gap-5 phone:order-2">
          <LickTab notes={notes} perBeat={perBeat} current={cursor} label={`${lick.title} as tab`} />
          {notation && <Notation notes={notes} lick={lick} tonic={tonic} />}
        </div>
        <Status className="min-h-7 phone:order-1">
          {mode === 'grade' ? (
            <Verdict
              kind={f.listening ? 'unsure' : 'info'}
              title={f.listening ? 'Not sure, try again' : 'Was the whole lick clean?'}
            />
          ) : mode === 'rep' && f.message ? (
            <Verdict
              kind={/expected|Right note|first note/.test(f.message) ? 'unsure' : 'info'}
              title={f.message}
            />
          ) : last ? (
            <Verdict
              kind={last.ok ? 'pass' : 'miss'}
              title={`${last.ok ? (last.mic ? 'Clean' : 'Got it') : 'Missed'} at ${last.bpm} bpm`}
              detail={last.mic ? 'heard every note in order' : undefined}
            />
          ) : null}
        </Status>
        <Actions>
          <Button size="lg" kbd="ArrowLeft" onClick={() => act('left')} disabled={mode === 'rep'}>
            {mode === 'grade' ? 'Missed' : mode === 'demo' ? 'Stop' : 'Hear it'}
          </Button>
          <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => act('right')}>
            {mode === 'grade' ? 'Got it' : mode === 'rep' ? 'Stop' : 'Start a rep'}
          </Button>
        </Actions>
        <div className="flex flex-col gap-5 phone:order-3">
          {bpm !== null && <BpmControl bpm={bpm} onChange={setBpm} />}
          <Button variant="ghost" className="self-start" onClick={onDone}>
            Next step: three positions
          </Button>
        </div>
      </section>
      <p className="text-base text-muted">
        Use headphones or an audio interface, so the mic hears your guitar and not the click.
      </p>
      <MicOff>With the mic on, it follows the whole lick and passes a clean rep.</MicOff>
    </>
  )
  return frame(
    content,
    <LickNeck notes={notes} step={cursor} window={window} label={`${where} · burst mode`} />,
  )
}
