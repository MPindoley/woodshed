import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { saveAttempt } from '../../data/db'
import { LICK_STEPS, lickExercise, type LickStep } from '../../practice/vocab'
import { lickNotes, lickPositions, type Lick, type LickNote } from '../../theory/licks'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Stepper } from '../../ui/Engraving'
import { Segmented, Toggle } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { usePedal } from '../today/running'
import { Burst } from './Burst'
import { LickNeck, LickTab } from './LickTab'
import { Notation } from './Notation'
import { expectedNotes, fretSpan, isMinor, nextKeys, STEP_NAMES, targetBpm } from './plan'
import { useFollow, useLickPlayer } from './useLickPlayer'

/** Lays out a step's content and its neck: a page of its own by default, or a host's (the Vocabulary page). */
export type Frame = (content: ReactNode, board: ReactNode) => ReactNode

export interface LickStepsProps {
  lick: Lick
  step: LickStep
  /** The key to play it in (the lick's home key by default). */
  tonic?: string
  /** A first fret to finger it from (the home fingering by default). */
  window?: number
  /** The step is done: passed, or graded by Matt. */
  onDone: () => void
  frame?: Frame
  /** Standard notation under the tab. */
  notation?: boolean
}

/** What one try of a step plays: its notes and how it is named, on the page and under the neck. */
interface Item {
  notes: LickNote[]
  tonic: string
  prompt: string
  detail: string
  /** Key and frets, for the neck's caption ("A minor · frets 5–9"). */
  where: string
  /** Which try it is, after `where` in the caption ("slow", "position 2 of 3"). */
  what: string
  /** The position's first fret (the lowest note's by default), spotlit on the neck. */
  window?: number
}

const keyName = (tonic: string, minor: boolean) => `${music(tonic)} ${minor ? 'minor' : 'major'}`
const length = (notes: readonly LickNote[]) => Math.max(0, ...notes.map((n) => n.at + n.dur))

/**
 * The lick's five steps (CLAUDE.md 2026-12-22), one at a time: 1–3 are played here with the mic following the notes
 * in order (a mic pass, else → Got it / ← Missed), 4 and 5 say where they run. Saved as `lick-<id>-<step>`.
 */
export function LickSteps(props: LickStepsProps) {
  const { lick, step, tonic = lick.tonic, window } = props
  const { capo } = useNeck()
  const frame =
    props.frame ??
    ((content, board) => (
      <Page title={lick.title} board={board}>
        {content}
      </Page>
    ))
  const header = (
    <>
      <StandardTuning />
      <Stepper steps={STEP_NAMES} current={LICK_STEPS.indexOf(step)} label={`${lick.title}: steps`} />
    </>
  )
  const list = useMemo((): Item[] => {
    const minor = isMinor(lick)
    if (step === 'positions')
      return lickPositions(lick, tonic, capo).map((p, k, all) => {
        const where = `${keyName(tonic, minor)} · frets ${fretSpan(p.notes, capo, p.window)}`
        return {
          notes: p.notes,
          tonic,
          prompt: `Position ${k + 1} of ${all.length}`,
          detail: where,
          where,
          what: `position ${k + 1} of ${all.length}`,
          window: p.window,
        }
      })
    if (step === 'keys')
      return nextKeys(tonic, minor).map((t, k) => {
        const notes = lickNotes(lick, t, undefined, capo)
        return {
          notes,
          tonic: t,
          prompt: keyName(t, minor),
          detail: `Key ${k + 1} of 3, round the circle from ${keyName(tonic, minor)}`,
          where: `${keyName(t, minor)} · frets ${fretSpan(notes, capo)}`,
          what: `key ${k + 1} of 3`,
        }
      })
    const notes = lickNotes(lick, tonic, window, capo)
    return [
      {
        notes,
        tonic,
        prompt: 'Play it slowly',
        detail: keyName(tonic, minor),
        where: `${keyName(tonic, minor)} · frets ${fretSpan(notes, capo, window)}`,
        what: 'slow',
        window,
      },
    ]
  }, [lick, step, tonic, window, capo])
  // After the slow step passes, burst mode follows (until the lick, step, key or capo changes).
  const id = `${lick.id} ${step} ${tonic} ${window} ${capo}`
  const [burstFor, setBurstFor] = useState<string | null>(null)
  if (burstFor === id)
    return <Burst {...props} notes={list[0]!.notes} where={list[0]!.where} header={header} frame={frame} />
  if (step === 'solo' || step === 'variation')
    return frame(
      <>
        {header}
        <Later step={step} />
      </>,
      <LickNeck
        notes={list[0]!.notes}
        step={null}
        window={window}
        label={`${list[0]!.where} · ${step === 'solo' ? 'in a solo' : 'a variation'}`}
      />,
    )
  return (
    <Practice
      id={id}
      {...props}
      list={list}
      header={header}
      frame={frame}
      onDone={step === 'slow' ? () => setBurstFor(id) : props.onDone}
    />
  )
}

/** Steps 1–3: one try per item (1 for slow, 3 positions, 3 keys); the step passes when each is got. */
function Practice({
  id,
  lick,
  step,
  list,
  header,
  frame,
  notation,
  onDone,
}: LickStepsProps & { id: string; list: Item[]; header: ReactNode; frame: Frame }) {
  const perBeat = lick.perBeat ?? 4
  const [k, setK] = useState(0)
  const [round, setRound] = useState(0)
  const [heard, setHeard] = useState<boolean[]>([])
  const [revealed, setRevealed] = useState(false)
  const [speed, setSpeed] = useState(step === 'slow' ? 50 : 75)
  const [withClick, setClick] = useState(true)
  // A new lick, step, key or capo starts the step over. Not a `key`: the page is drawn in here, and drawing it anew
  // would lose the scroll place and the focus of the select that changed it.
  const [was, setWas] = useState(id)
  if (was !== id) {
    setWas(id)
    setK(0)
    setRound((r) => r + 1)
    setHeard([])
    setRevealed(false)
    setSpeed(step === 'slow' ? 50 : 75)
  }
  const item = list[was === id ? k : 0]!
  const expected = useMemo(() => expectedNotes(item.notes), [item])
  const f = useFollow(expected, `${k}:${round}`, () => {})
  const player = useLickPlayer()
  const { stop } = player
  useEffect(() => stop, [id, stop])
  const bpm = Math.round((targetBpm(lick) * speed) / 100)
  const last = k + 1 === list.length

  const hear = () => {
    // A follow half-walked before the playback starts over.
    setRound((r) => r + 1)
    player.play({
      steps: length(item.notes),
      sec: 60 / bpm / perBeat,
      perBeat,
      notes: item.notes,
      click: withClick,
    })
  }
  const save = (result: 'pass' | 'miss', source: 'mic' | 'self') =>
    saveAttempt({
      exercise: lickExercise(lick.id, step),
      item: `${lick.title}: ${item.prompt}`,
      result,
      source,
    }).catch((e) => console.warn('Could not save the attempt', e))
  const mark = (ok: boolean) => {
    player.stop()
    setRevealed(false)
    setRound((r) => r + 1)
    if (!ok) return void save('miss', 'self')
    const mics = [...heard]
    mics[k] = f.pass
    setHeard(mics)
    if (!last) return setK(k + 1)
    void save('pass', mics.every(Boolean) ? 'mic' : 'self')
    onDone()
  }
  const reveal = () => {
    if (revealed) return mark(false)
    setRevealed(true)
    hear()
  }
  useKeys({ ' ': () => (revealed ? mark(true) : reveal()), ArrowRight: () => mark(true), ArrowLeft: reveal })
  usePedal(revealed ? 'Missed' : 'Hear it', last ? 'Got it' : 'Got it, next')

  const message = f.message
  const unsure = /expected|Right note|first note/.test(message)
  const content = (
    <>
      {header}
      <section aria-label="Step" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-display font-extrabold">{item.prompt}</p>
          <p className="text-lg text-muted">
            {item.detail}
            {step === 'slow' && ` · ${speed}% · ${bpm} bpm`}
          </p>
        </div>
        {/* On a phone the actions come first, under the prompt and above the neck; the tab follows. */}
        <div className="flex flex-col gap-5 phone:order-2">
          <LickTab
            notes={item.notes}
            perBeat={perBeat}
            current={player.step}
            label={`${lick.title}, ${item.prompt}, as tab`}
          />
          {notation && <Notation notes={item.notes} lick={lick} tonic={item.tonic} />}
        </div>
        <Status className="min-h-7 phone:order-1">
          {f.pass ? (
            <Verdict kind="pass" title="Heard it" detail="every note, in order" />
          ) : message ? (
            <Verdict kind={unsure ? 'unsure' : 'info'} title={message} />
          ) : f.listening ? (
            <Verdict kind="info" title="Listening…" detail="play the notes in order" />
          ) : (
            <p className="text-lg text-muted">
              {revealed ? 'Play it back, then grade it.' : 'Play it, then grade it.'}
            </p>
          )}
        </Status>
        <Actions>
          <Button size="lg" kbd="ArrowLeft" onClick={reveal}>
            {revealed ? 'Missed' : 'Hear it'}
          </Button>
          <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => mark(true)}>
            {last ? 'Got it' : 'Got it, next'}
          </Button>
        </Actions>
      </section>
      <MicOff>With the mic on, it hears the notes in order and passes the step.</MicOff>
      <Disclosure label="Playback" summary={`${speed}% · ${bpm} bpm${withClick ? ' · click' : ''}`}>
        <Segmented
          label="Speed"
          value={speed}
          options={[50, 75, 100].map((s) => [s, `${s}%`] as const)}
          onChange={setSpeed}
        />
        <Toggle label="A click under it" checked={withClick} onChange={setClick} />
        <Button className="self-start" onClick={hear}>
          Play at {speed}%
        </Button>
      </Disclosure>
    </>
  )
  return frame(
    content,
    <LickNeck
      notes={item.notes}
      step={player.step}
      window={item.window}
      label={`${item.where} · ${item.what}`}
    />,
  )
}

/** Steps 4 and 5 run in Today; here they say how. */
function Later({ step }: { step: 'solo' | 'variation' }) {
  const solo = step === 'solo'
  return (
    <section aria-label="Step" className="flex flex-col gap-3">
      <p className="text-display font-extrabold">{solo ? 'Work it into a solo' : 'Make a variation'}</p>
      <p className="max-w-2xl text-lg">
        {solo
          ? 'On days when its card and chart suit the lick, Today’s Solo block listens for its shape, in any key or octave, and passes this step when it hears it. You can try it over the band in the Soloing Gym any time.'
          : 'Today’s Create block asks for a variation of the lick and keeps your take. The mutator below suggests a few to start from.'}
      </p>
      <Link to={solo ? '/solo' : '/today'} className="self-start text-lg font-semibold text-ink underline">
        {solo ? 'Open the Soloing Gym' : 'Open Today'}
      </Link>
    </section>
  )
}
