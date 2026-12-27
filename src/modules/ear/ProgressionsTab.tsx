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
}) {
  const { tonic, minor, level, header, options, summary } = props
  const [prog, setProg] = useState(() => earProgression(level))
  return (
    <Page title="Ear">
      {header}
      <ProgressionAnswer
        tonic={tonic}
        minor={minor}
        level={level}
        prog={prog}
        next={{ label: 'Next', run: () => setProg(earProgression(level)) }}
      />
      {options && <Disclosure summary={summary}>{options}</Disclosure>}
    </Page>
  )
}

/**
 * One progression to name: play it on the band, pick its chords in order (saved once answered), or show the
 * answer. → plays it, then goes on with `next` once it is answered or shown; ← shows the answer; the number keys pick.
 */
export function ProgressionAnswer(props: {
  tonic: string
  minor?: string
  level: number
  prog: NumberChord[]
  next: { label: string; run: () => void }
  /** Play it on mount (Today). */
  auto?: boolean
}) {
  const { tonic, minor, level, prog, next } = props
  const [answer, setAnswer] = useState<NumberChord[]>([])
  const [shown, setShown] = useState(false)
  const [playing, setPlaying] = useState(!!props.auto)
  // A new progression starts a new answer.
  const [seen, setSeen] = useState(prog)
  if (seen !== prog) {
    setSeen(prog)
    setAnswer([])
    setShown(false)
  }
  const bars = realize(prog, tonic).map((c) => [c])
  const heard = useBacking(playing, { bars, style: STYLES.pop, bpm: STYLES.pop.bpm, mute: ON }, prog)
  const pool = earPool(level)
  const answered = answer.length === prog.length
  const done = answered || shown
  const right = answer.filter((c, i) => sameChord(c, prog[i]!)).length

  const pick = (c: NumberChord) => {
    if (done) return
    const a = [...answer, c]
    setAnswer(a)
    if (a.length < prog.length) return
    saveAttempt({
      exercise: 'ear-progression',
      item: `${formatBars(prog.map((x) => [x]))} in ${tonic}`,
      result: a.every((x, i) => sameChord(x, prog[i]!)) ? 'pass' : 'miss',
      source: 'answer',
    }).catch((e) => console.warn('Could not save the attempt', e))
  }
  const undo = () => !done && setAnswer((a) => a.slice(0, -1))
  const toggle = () => setPlaying((p) => !p)
  useKeys({
    ' ': toggle,
    Backspace: undo,
    ArrowRight: done ? next.run : toggle,
    ...(!done && { ArrowLeft: () => setShown(true) }),
    ...(!done && Object.fromEntries(pool.map((c, i) => [EAR_KEYS[i]!, () => pick(c)]))),
  })
  usePedal(done ? undefined : 'Show answer', done ? next.label : playing ? 'Stop' : 'Play it')

  const realized = realize(pool, tonic)
  const cols = realized.length <= 5 ? realized.length : Math.ceil(realized.length / 2)
  const play = (primary: boolean) => (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      size="lg"
      kbd={primary ? 'ArrowRight' : ' '}
      icon={primary ? undefined : <Icon name={playing ? 'stop' : 'play'} />}
      onClick={toggle}
    >
      {playing ? 'Stop' : 'Play it'}
    </Button>
  )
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
          shown && <Verdict kind="info" title="The answer" detail="Not saved" />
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
            <Chip key={c.symbol} className="h-16" onClick={() => pick(pool[i]!)}>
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
        {done ? (
          <>
            {play(false)}
            <Button variant="primary" size="lg" kbd="ArrowRight" onClick={next.run}>
              {next.label}
            </Button>
          </>
        ) : (
          <>
            <Button size="lg" kbd="ArrowLeft" onClick={() => setShown(true)}>
              Show answer
            </Button>
            {play(true)}
          </>
        )}
      </Actions>
    </section>
  )
}
