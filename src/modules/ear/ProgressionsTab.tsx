import { useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { earPool, earProgression, sameChord } from '../../theory/ear-progressions'
import { formatBars, realize, type NumberChord } from '../../theory/numbers'
import { Button, Check, Chip } from '../../ui/Button'
import { Stepper } from '../../ui/Engraving'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
import { useBacking } from '../harmony/useBacking'
import { Actions, Options } from './Options'

const ON = { drums: false, bass: false, keys: false }
const STEPS = ['Listen', 'Pick the chords', 'Check']

/** Hear a 4-bar progression on the band and answer in numbers. */
export function ProgressionsTab(props: {
  tonic: string
  level: number
  header: ReactNode
  /** Settings folded under the drill; `summary` names them. */
  options?: ReactNode
  summary?: string
}) {
  const { tonic, level, header, options, summary } = props
  const [prog, setProg] = useState(() => earProgression(level))
  const [answer, setAnswer] = useState<NumberChord[]>([])
  const [playing, setPlaying] = useState(false)
  const bars = realize(prog, tonic).map((c) => [c])
  const heard = useBacking(playing, { bars, style: STYLES.pop, bpm: STYLES.pop.bpm, mute: ON })
  const pool = earPool(level)
  const done = answer.length === prog.length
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
  const next = () => {
    setProg(earProgression(level))
    setAnswer([])
  }
  const undo = () => !done && setAnswer((a) => a.slice(0, -1))
  useKeys({
    ' ': () => setPlaying((p) => !p),
    Backspace: undo,
    ArrowRight: () => done && next(),
  })

  const realized = realize(pool, tonic)
  const cols = realized.length <= 5 ? realized.length : Math.ceil(realized.length / 2)
  const play = (primary: boolean) => (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      size="lg"
      kbd=" "
      icon={<Icon name={playing ? 'stop' : 'play'} />}
      onClick={() => setPlaying(!playing)}
    >
      {playing ? 'Stop' : 'Play it'}
    </Button>
  )
  return (
    <Page title="Ear">
      {header}
      <section aria-label="Progression ear" className="flex flex-col gap-5">
        <Stepper steps={STEPS} current={done ? 2 : answer.length ? 1 : 0} label="Steps" />
        <div className="min-h-7">
          {done && (
            <Verdict
              kind={right === prog.length ? 'pass' : 'miss'}
              title={`${right} of ${prog.length} chords`}
              detail={right === prog.length ? undefined : 'play it again and listen for the changes'}
            />
          )}
        </div>
        <p className="text-lg text-muted">
          Four bars in {music(tonic)}, starting on 1. Pick the chords in order.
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
                className="h-16"
                onClick={() => pick(pool[i]!)}
                aria-label={`${c.number}, ${c.symbol}`}
              >
                <span className="text-2xl font-extrabold">
                  <NumberLabel label={c.number} />
                </span>
                <span className="text-sm font-normal text-muted">{music(c.symbol)}</span>
              </Chip>
            ))}
          </div>
        )}
        <Actions>
          {done ? (
            <>
              {play(false)}
              <Button variant="primary" size="lg" kbd="ArrowRight" onClick={next}>
                Next
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" kbd="Backspace" disabled={!answer.length} onClick={undo}>
                Undo
              </Button>
              {play(true)}
            </>
          )}
        </Actions>
      </section>
      {options && <Options summary={summary}>{options}</Options>}
    </Page>
  )
}
