import { use, useEffect, useEffectEvent, useRef, useState } from 'react'
import { saveAttempt } from '../../data/db'
import { dayNumber, localDate } from '../../practice/calendar'
import { lessonExercise, unitOf, type UnitId } from '../../practice/course'
import { stepsOf, type Line } from '../../practice/lesson-lines'
import { lessonOf, recallOf } from '../../practice/lessons'
import { Actions, Button, IconButton } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { PedalOwnsPrimary } from '../../ui/primary'
import { HintContext, useSettings } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { playVibrato } from '../technique/demo'
import { usePedal } from '../today/running'
import { useLickPlayer } from '../vocab/useLickPlayer'
import { LessonNeck, LessonPicture } from './LessonPicture'

const today = () => dayNumber(localDate(Date.now()))

/**
 * A unit's lesson (`new`): its cards one at a time, then a question. Or one question about a lesson learned
 * (`recall`), a different one each day. `onDone` once it is answered. → goes on and ← goes back; at the question
 * → shows the answer, then → is "Knew it" and ← "Not yet".
 */
export function LessonPlayer(props: { unit: UnitId; kind: 'new' | 'recall'; onDone: () => void }) {
  const { unit, kind, onDone } = props
  const { title, drill } = unitOf(unit)
  const lesson = lessonOf(unit)
  const cards = kind === 'new' ? lesson.cards : []
  const [day] = useState(today)
  const question = kind === 'new' ? lesson.question : recallOf(unit, day)
  /** The card on screen; past the last one, the question. */
  const [at, setAt] = useState(0)
  const [answered, setAnswered] = useState<'no' | 'shown' | 'pass' | 'miss'>('no')
  const card = cards[at]
  const line = card ? card.line : answered === 'no' ? undefined : question.line

  const inSession = use(PedalOwnsPrimary)
  const player = useLickPlayer()
  const { stop } = player
  const hear = (l: Line) => {
    // shortcut: the vibrato demo rings out (2.5 s) when he moves on; give it a stop if one ever gets longer.
    const shaken = l.notes.find((n) => n.tech.includes('vibrato'))
    if (shaken) playVibrato(shaken.midi, 5, 75)
    player.play({
      steps: stepsOf(l),
      sec: 60 / l.bpm / l.perBeat,
      perBeat: l.perBeat,
      click: l.click,
      notes: l.notes.filter((n) => n !== shaken),
    })
  }
  const autoplay = useEffectEvent((l: Line) => hear(l))
  // Every line sounds once by itself when it comes up, and again when a paused session goes on.
  useEffect(() => {
    if (!line) return
    autoplay(line)
    return stop
  }, [line, stop])

  // A new card is read from its top, however far down the last one was.
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Braces: Chrome's scrollIntoView returns a promise, which React would take for the cleanup.
    top.current?.scrollIntoView({ block: 'nearest' })
  }, [at, answered])

  const grade = (result: 'pass' | 'miss') => {
    stop()
    setAnswered(result)
    saveAttempt({ exercise: lessonExercise(unit), item: question.question, result, source: 'self' }).catch(
      (e) => console.warn('Could not save the lesson', e),
    )
  }
  const done = answered === 'pass' || answered === 'miss'

  type Act = [label: string, run: () => void]
  const right: Act = card
    ? ['Next', () => setAt(at + 1)]
    : answered === 'no'
      ? ['Show answer', () => setAnswered('shown')]
      : answered === 'shown'
        ? ['Knew it', () => grade('pass')]
        : ['Go on', onDone]
  const left: Act | undefined =
    answered === 'shown'
      ? ['Not yet', () => grade('miss')]
      : done
        ? undefined
        : at > 0
          ? ['Back', () => setAt(at - 1)]
          : line && ['Hear it again', () => hear(line)]
  useKeys({ ' ': right[1], ArrowRight: right[1], ...(left && { ArrowLeft: left[1] }) })
  usePedal(left?.[0], right[0])

  const shown = done ? undefined : line
  // Muted strings have no place on the neck, a tab shows its own, and more than a line of bars takes its room.
  const onNeck =
    shown &&
    shown.show !== 'tab' &&
    !(shown.chart && shown.chart.split(' ').length > 4) &&
    shown.notes.some((n) => !n.tech.includes('mute'))
  const heading = card ? card.title : question.question
  return (
    <HintContext value="full">
      <Page
        title={kind === 'new' ? `Lesson: ${title}` : `From the lesson: ${title}`}
        board={onNeck && <LessonNeck line={shown} step={player.step} />}
        beside
      >
        <section
          aria-label={kind === 'new' ? 'Lesson' : 'Question'}
          className="flex flex-col gap-5 phone:gap-3"
        >
          <div className="flex max-w-3xl flex-col gap-3 phone:gap-2">
            <div ref={top} className="flex scroll-mt-52 items-start justify-between gap-3">
              {/* A live region that stays: the new card's title is read out, and the focus stays on the button. */}
              <div role="status" className="min-w-0">
                <p className="text-base font-semibold text-muted phone:text-sm">
                  {kind === 'new' ? `Card ${at + 1} of ${cards.length + 1}` : `From “${music(title)}”`}
                </p>
                <h2 className="text-2xl leading-tight font-extrabold phone:text-xl">
                  <ChartText text={heading} />
                </h2>
              </div>
              {shown && (
                <IconButton
                  label={player.playing ? 'Stop' : 'Hear it'}
                  onClick={() => (player.playing ? stop() : hear(shown))}
                >
                  <Icon name={player.playing ? 'stop' : 'volume'} />
                </IconButton>
              )}
            </div>
            {card && (
              <p className="text-xl leading-relaxed phone:text-lg phone:leading-normal">
                <ChartText text={card.text} />
              </p>
            )}
            <Status>
              {!card && answered !== 'no' && (
                <p className="text-xl leading-relaxed phone:text-lg phone:leading-normal">
                  <ChartText text={question.answer} />
                </p>
              )}
            </Status>
          </div>
          <Status>
            {done && (
              <Verdict
                kind="info"
                title={answered === 'pass' ? 'Good.' : 'That’s fine.'}
                detail={
                  answered === 'miss'
                    ? 'Questions about it come back on other days.'
                    : kind === 'new'
                      ? `Its drill: ${drill}`
                      : undefined
                }
              />
            )}
          </Status>
          {/* A session's pedal bar has these two buttons already, and the example needs the room. */}
          {!inSession && (
            <Actions>
              {left && (
                <Button size="lg" kbd="ArrowLeft" onClick={left[1]}>
                  {left[0]}
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                kbd="ArrowRight"
                className="phone:col-start-2"
                onClick={right[1]}
              >
                {right[0]}
              </Button>
            </Actions>
          )}
          {shown && (
            <>
              {!onNeck && (
                <p className="text-base font-semibold">
                  <ChartText text={shown.label} />
                </p>
              )}
              <LessonPicture line={shown} step={player.step} />
              <StandardTuning />
              <CapoOff />
            </>
          )}
        </section>
      </Page>
    </HintContext>
  )
}

/** Lessons count frets from the nut, and the neck counts them from the capo. */
function CapoOff() {
  const capo = useSettings((s) => s.capo)
  const set = useSettings((s) => s.set)
  if (!capo) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p className="text-base">Lessons count frets without a capo. Yours is at fret {capo}.</p>
      <Button size="sm" onClick={() => set({ capo: 0 })}>
        Take the capo off
      </Button>
    </div>
  )
}
