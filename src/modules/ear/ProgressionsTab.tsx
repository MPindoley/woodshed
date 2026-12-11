import { useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { earPool, earProgression, sameChord } from '../../theory/ear-progressions'
import { formatBars, realize, type NumberChord } from '../../theory/numbers'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { PlayButton } from '../rhythm/parts'
import { DiatonicRow } from '../harmony/DiatonicRow'
import { Timeline } from '../harmony/Timeline'
import { useBacking } from '../harmony/useBacking'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
const ON = { drums: false, bass: false, keys: false }

/** Hear a 4-bar progression on the band and answer in numbers. */
export function ProgressionsTab({
  tonic,
  level,
  header,
}: {
  tonic: string
  level: number
  header: ReactNode
}) {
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
  useKeys({
    ' ': () => setPlaying((p) => !p),
    Backspace: () => !done && setAnswer((a) => a.slice(0, -1)),
    ArrowRight: () => done && next(),
  })

  const realized = realize(pool, tonic)
  return (
    <Page title="Ear">
      {header}
      <section
        aria-label="Progression ear"
        className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <PlayButton playing={playing} onClick={() => setPlaying(!playing)} />
          <p className="text-lg text-muted">Four bars in {tonic}, starting on 1. Pick the chords in order.</p>
        </div>
        <ol aria-label="Your answer" className="flex min-h-12 flex-wrap gap-2 text-2xl tabular-nums">
          {prog.map((c, i) => {
            const a = answer[i]
            const mark = done && a ? (sameChord(a, c) ? ' ✓' : ' ✗') : ''
            return (
              <li key={i} className="min-w-20 rounded-md border border-line px-3 py-1 phone:min-w-16">
                {a ? realize([a], tonic)[0]!.number : '·'}
                {mark}
              </li>
            )
          })}
        </ol>
        {!done ? (
          <>
            <DiatonicRow
              chords={realized}
              labels="nashville"
              onPick={(c) => pick(pool[realized.indexOf(c)]!)}
            />
            <div>
              <button type="button" className={button} onClick={() => setAnswer((a) => a.slice(0, -1))}>
                Undo (Backspace)
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-2xl" aria-live="polite">
              {right} of {prog.length} right
            </p>
            <Timeline
              bars={bars}
              labels="nashville"
              heard={heard && heard.bar >= 0 ? heard : null}
              selected={{ bar: -1, chord: -1 }}
              onSelect={() => {}}
            />
            <div>
              <button type="button" className={button} onClick={next}>
                Next progression (→)
              </button>
            </div>
          </>
        )}
      </section>
    </Page>
  )
}
