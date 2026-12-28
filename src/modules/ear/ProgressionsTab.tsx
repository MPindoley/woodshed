import { useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { EAR_KEYS, earPool, earProgression, sameChord } from '../../theory/ear-progressions'
import { formatBars, realize, type NumberChord } from '../../theory/numbers'
import { Actions, Button, Check, Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Stepper } from '../../ui/Engraving'
import { Icon } from '../../ui/icons'
import { Kbd } from '../../ui/Kbd'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
import { useBacking } from '../harmony/useBacking'
import { usePedal } from '../today/running'

const ON = { drums: false, bass: false, keys: false }
const STEPS = ['Listen', 'Pick the chords', 'Check']

/** Hear a 4-bar progression on the band and answer in numbers. */
export function ProgressionsTab(props: {
  tonic: string
  /** The minor key chosen, when `tonic` is its relative major. */
  minor?: string
  level: number
  header: ReactNode
  /** Settings folded under the drill; `summary` names them. */
  options?: ReactNode
  summary?: string
  /** Play the first one on mount too (Today). */
  auto?: boolean
  /** → at the end of a progression hands over here instead of making a new one. */
  onNext?: () => void
}) {
  const { tonic, minor, level, header, options, summary, auto, onNext } = props
  const make = () => earProgression(level)
  const [{ n, prog }, setItem] = useState(() => ({ n: 0, prog: make() }))
  return (
    <Page title="Ear">
      {header}
      <ProgressionAnswer
        key={n}
        tonic={tonic}
        minor={minor}
        level={level}
        prog={prog}
        auto={auto || n > 0}
        next={{ label: 'Next', run: onNext ?? (() => setItem({ n: n + 1, prog: make() })) }}
      />
      {options && <Disclosure summary={summary}>{options}</Disclosure>}
    </Page>
  )
}

/**
 * One progression to name (`key` it by progression): play it on the band, then pick its chords in order with a tap or
 * the number keys. Nothing can be answered before its first bar has sounded. By pedal, ← shows the answer; then → is
 * "I had it" and ← "Missed". Either way it is saved once, and → goes on with `next`.
 */
export function ProgressionAnswer(props: {
  tonic: string
  minor?: string
  level: number
  prog: NumberChord[]
  next: { label: string; run: () => void }
  /** Play it on mount (Today, and every one after the first). */
  auto?: boolean
}) {
  const { tonic, minor, level, prog, next } = props
  const [answer, setAnswer] = useState<NumberChord[]>([])
  /** The answer was shown before it was picked: the player says whether they had it. */
  const [shown, setShown] = useState(false)
  const [self, setSelf] = useState<boolean | null>(null)
  const [playing, setPlaying] = useState(!!props.auto)
  const [sounded, setSounded] = useState(false)
  const bars = realize(prog, tonic).map((c) => [c])
  const heard = useBacking(playing, { bars, style: STYLES.pop, bpm: STYLES.pop.bpm, mute: ON }, prog)
  if (!sounded && heard && heard.index >= 0) setSounded(true)
  const pool = earPool(level)
  const answered = answer.length === prog.length
  /** The answer is up; `graded`: and saved. */
  const done = answered || shown
  const graded = answered || self !== null
  const right = answer.filter((c, i) => sameChord(c, prog[i]!)).length

  const save = (ok: boolean, source: 'answer' | 'self') =>
    void saveAttempt({
      exercise: 'ear-progression',
      item: `${formatBars(prog.map((x) => [x]))} in ${tonic}`,
      result: ok ? 'pass' : 'miss',
      source,
    }).catch((e) => console.warn('Could not save the attempt', e))
  const pick = (c: NumberChord) => {
    if (done || !sounded) return
    const a = [...answer, c]
    setAnswer(a)
    if (a.length === prog.length)
      save(
        a.every((x, i) => sameChord(x, prog[i]!)),
        'answer',
      )
  }
  const grade = (ok: boolean) => {
    setSelf(ok)
    save(ok, 'self')
  }
  const undo = () => !done && setAnswer((a) => a.slice(0, -1))
  const toggle = () => setPlaying((p) => !p)
  // What the two feet (and the two buttons) do now.
  const left = graded || !sounded ? undefined : shown ? 'Missed' : 'Show answer'
  const main = graded ? next.label : shown ? 'I had it' : playing ? 'Stop' : 'Play it'
  const goLeft = () => (!sounded ? setPlaying(true) : shown ? grade(false) : setShown(true))
  const goRight = graded ? next.run : shown ? () => grade(true) : toggle
  useKeys({
    ' ': toggle,
    Backspace: undo,
    ArrowRight: goRight,
    ...(!graded && { ArrowLeft: goLeft }),
    ...(!done && Object.fromEntries(pool.map((c, i) => [EAR_KEYS[i]!, () => pick(c)]))),
  })
  usePedal(left, main)

  const realized = realize(pool, tonic)
  const cols = realized.length <= 5 ? realized.length : Math.ceil(realized.length / 2)
  return (
    <section aria-label="Progression ear" className="flex flex-col gap-5">
      <Stepper steps={STEPS} current={done ? 2 : answer.length ? 1 : 0} label="Steps" />
      <div className="min-h-7" role="status">
        {answered ? (
          <Verdict
            kind={right === prog.length ? 'pass' : 'miss'}
            title={`${right} of ${prog.length} chords`}
          />
        ) : (
          shown &&
          (self === null ? (
            <Verdict kind="info" title="The answer" detail="did you have it?" />
          ) : (
            <Verdict kind={self ? 'pass' : 'miss'} title={self ? 'Got it' : 'Missed'} />
          ))
        )}
      </div>
      <p className="text-lg text-muted">
        Four bars in {music(tonic)}
        {minor && `, the relative major of ${music(minor)} minor`}, starting on 1. Pick the chords in order.
      </p>
      <ol aria-label="Your answer" className="grid grid-cols-4 border-y border-ink">
        {prog.map((c, i) => {
          const a = answer[i]
          const here = !done && i === answer.length
          const real = bars[i]![0]!
          return (
            <li
              key={i}
              aria-current={here ? 'step' : undefined}
              className="relative flex min-h-28 flex-col items-center justify-center gap-1 border-l border-ink py-2 last:border-r-4"
            >
              {heard?.bar === i && <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-ink" />}
              <span className="text-display font-extrabold">
                {a ? (
                  <NumberLabel label={realize([a], tonic)[0]!.number} />
                ) : done ? (
                  <span className="text-muted">
                    <NumberLabel label={real.number} />
                  </span>
                ) : (
                  <span aria-hidden>&nbsp;</span>
                )}
              </span>
              {done && a && (
                <span className="flex min-h-6 items-center gap-1 text-base text-muted">
                  {sameChord(a, c) ? (
                    <Check className="size-4 text-ink" />
                  ) : (
                    <>
                      it was <NumberLabel label={real.number} />
                    </>
                  )}
                </span>
              )}
              {done && <span className="text-sm text-muted">{music(real.symbol)}</span>}
              {here && <span aria-hidden className="absolute inset-x-3 bottom-1.5 h-[3px] bg-ink" />}
            </li>
          )
        })}
      </ol>
      {!done && (
        <div
          role="group"
          aria-label="Chords in the key"
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 6rem))` }}
        >
          {realized.map((c, i) => (
            <Chip
              key={c.symbol}
              disabled={!sounded}
              className={`h-16 ${sounded ? '' : 'opacity-40'}`}
              onClick={() => pick(pool[i]!)}
            >
              <span className="flex items-center gap-2 text-2xl font-extrabold">
                <span aria-hidden className="contents">
                  <Kbd k={EAR_KEYS[i]!} />
                </span>
                <NumberLabel label={c.number} />
              </span>{' '}
              <span className="text-sm font-normal text-muted">{music(c.symbol)}</span>
              <span className="sr-only"> (key {EAR_KEYS[i]})</span>
            </Chip>
          ))}
        </div>
      )}
      {!done && answer.length > 0 && (
        <Button variant="ghost" kbd="Backspace" onClick={undo} className="self-start">
          Undo
        </Button>
      )}
      <Actions>
        {!graded && (
          <Button size="lg" kbd="ArrowLeft" disabled={!sounded} onClick={goLeft}>
            {shown ? 'Missed' : 'Show answer'}
          </Button>
        )}
        <Button
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          className={graded ? 'phone:col-start-2' : ''}
          onClick={goRight}
        >
          {main}
        </Button>
        {done && (
          <Button
            variant="ghost"
            kbd=" "
            icon={<Icon name={playing ? 'stop' : 'play'} />}
            className="phone:col-span-2"
            onClick={toggle}
          >
            {playing ? 'Stop the band' : 'Play it again'}
          </Button>
        )}
      </Actions>
    </section>
  )
}
