import { useMemo, useRef, useState, type ReactNode } from 'react'
import { STYLES, type Style } from '../../audio/styles'
import { useMic } from '../../audio/mic'
import { saveAttempt } from '../../data/db'
import { saveTake, starTake } from '../../data/recordings'
import { localDate } from '../../practice/calendar'
import { CARDS, check } from '../../practice/cards'
import { levelKey, LEVELS, type Capstone } from '../../practice/curriculum'
import { earProgression } from '../../theory/ear-progressions'
import { parseBars, realize, type RealizedChord } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import type { Key } from '../../theory/types'
import { MicOff } from '../../ui/MicOff'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { ProgressionAnswer } from '../ear/ProgressionsTab'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { SoloDrill, type Goal, type TakeNote } from '../solo/SoloDrill'
import { useSolo } from '../solo/store'
import { changesLanded, comping, ownPiece, voiceLedRun } from './capstones'
import { TimedSteps } from './TimedSteps'

interface Common {
  c: Capstone
  /** The page header and the capstone's task, above the run. */
  brief: ReactNode
  onTake?: (t: TakeNote) => void
  auto?: boolean
}

const warn = (e: unknown) => console.warn('Could not save', e)
/** The week's key at the level a capstone ends. */
const weekKey = (c: Capstone) =>
  levelKey(LEVELS.find((l) => l.capstone?.id === c.id)!.id, localDate(Date.now()))
const ALL_PARTS = { drums: false, bass: false, keys: false }
const BARS_16 = 'The take stops by itself after 16 bars.'

/**
 * A level's capstone, run anywhere (Today's Capstone block, the level panel): the task in one sentence and
 * what a mic pass needs, → to start and stop, a listen-back, then → Got it or ← Not yet. A mic pass is saved at
 * once. Attempts and takes are saved as `capstone-<id>`; `onTake` reports each take as it ends, with `grade`
 * while it still needs one (as Today's Solo block does).
 */
export function CapstoneRunner(props: {
  capstone: Capstone
  header?: ReactNode
  onTake?: (t: TakeNote) => void
  /** Start on mount (Today). */
  auto?: boolean
}) {
  const c = props.capstone
  const common: Common = {
    c,
    brief: (
      <>
        {props.header}
        <Brief c={c} />
      </>
    ),
    onTake: props.onTake,
    auto: props.auto,
  }
  switch (c.id) {
    case 2:
      return <VoiceLed key={2} {...common} />
    case 3:
      return (
        <Library
          key={3}
          {...common}
          chart="Slow 12-bar blues"
          tonic="A"
          choruses={3}
          line="Land each change on a chord tone: the neck shows them, each 3rd ringed. The take stops by itself after 3 choruses."
          check={changesLanded}
        />
      )
    case 4:
      return <NameThenSolo key={4} {...common} />
    case 5:
      return (
        <Library
          key={5}
          {...common}
          chart="Minor home: 6- 4 1 5"
          choruses={4}
          line={`Strum the chords in time with the band. ${BARS_16}`}
          check={comping}
        />
      )
    case 6:
      return (
        <Library
          key={6}
          {...common}
          chart="Borrowed 4-"
          choruses={4}
          line={`Make it your own, and land each change on a chord tone. ${BARS_16}`}
          check={changesLanded}
        />
      )
    case 7:
      return <OwnPiece key={7} {...common} />
  }
}

function Brief({ c }: { c: Capstone }) {
  const micOn = useMic((m) => m.status === 'on')
  return (
    <section aria-label="Capstone" className="flex flex-col gap-1">
      <h2 className="text-xl font-extrabold">Capstone · {c.title}</h2>
      <p className="text-lg">{c.task}</p>
      <p className="text-base text-muted">Mic: {c.mic}</p>
      {!micOn && (
        <p className="text-base font-semibold">
          Turn the mic on before you start: a pass or your own grade needs the recording.
        </p>
      )}
    </section>
  )
}

const BPM_2 = 80

/** Capstone 2: G C D G voice-led on each string set over a click, every bar checked by the mic. */
function VoiceLed({ c, brief, onTake, auto }: Common) {
  const neck = useNeck()
  const steps = useMemo(() => voiceLedRun(neck), [neck])
  const summary = useRef('')
  /** The last run's saved take: starred when it passes, so pruning never drops it. */
  const saved = useRef<Promise<number | undefined> | null>(null)
  const save = (ok: boolean, source: 'mic' | 'self') => {
    onTake?.({ summary: summary.current })
    if (ok) void saved.current?.then((id) => void (id !== undefined && starTake(id, true).catch(warn)))
    saveAttempt({
      exercise: c.exercise,
      item: `G C D G voice-led on strings 3-2-1, 4-3-2, 5-4-3, 6-5-4 at ${BPM_2} bpm`,
      result: ok ? 'pass' : 'miss',
      source,
      bpm: BPM_2,
    }).catch(warn)
  }
  return (
    <TimedSteps
      title={`Capstone: ${c.title}`}
      steps={steps}
      bpm={BPM_2}
      header={brief}
      auto={auto}
      onDone={({ heard, take }) => {
        const n = heard.filter(Boolean).length
        summary.current = take
          ? `Heard ${n} of ${heard.length} bars at ${BPM_2} bpm.`
          : 'Not recorded: the mic was off.'
        if (!take) return onTake?.({ summary: summary.current })
        // No band to save: the journal plays it as the audio alone.
        const p = saveTake({
          exercise: c.exercise,
          summary: summary.current,
          audio: take.audio,
          take: { latency: take.latency, heard },
        }).catch((e: unknown) => {
          warn(e)
          return undefined
        })
        saved.current = p
        if (n < heard.length)
          onTake?.({ summary: summary.current, grade: (ok) => save(ok, 'self'), saved: p })
      }}
      onGrade={save}
      // The last run, now never graded: the time-up card shows it without a grade to give.
      onStart={() => {
        if (summary.current) onTake?.({ summary: summary.current })
      }}
    />
  )
}

/** A capstone on the Soloing Gym: the Gym's position and labels, the lane of chord tones, the capstone's check. */
function OverBand(
  props: Common & {
    keyOf: Key
    bars: RealizedChord[][]
    style: Style
    bpm?: number
    mute?: typeof ALL_PARTS
    choruses?: number
    line: string
    check: Goal['check']
  },
) {
  const s = useSolo()
  const { c } = props
  return (
    <SoloDrill
      title={`Capstone: ${c.title}`}
      keyOf={props.keyOf}
      bars={props.bars}
      band={{ style: props.style, bpm: props.bpm ?? props.style.bpm, mute: props.mute ?? ALL_PARTS }}
      card="thirds"
      options={s.options}
      position={s.position}
      reference={s.reference}
      header={props.brief}
      onTake={props.onTake}
      auto={props.auto}
      goal={{ exercise: c.exercise, title: c.title, line: props.line, check: props.check }}
      choruses={props.choruses}
    />
  )
}

/** Capstones 3, 5 and 6: a library progression at its style's tempo, in the given key or the week's. */
function Library(
  props: Common & { chart: string; tonic?: string; choruses: number; line: string; check: Goal['check'] },
) {
  const [tonic] = useState(() => props.tonic ?? weekKey(props.c))
  const p = PROGRESSIONS.find((x) => x.name === props.chart)!
  const keyOf = useMemo(() => ({ tonic, mode: 'major' as const }), [tonic])
  const bars = useMemo(() => realizeBars(parseBars(p.text), keyOf), [p.text, keyOf])
  return <OverBand {...props} keyOf={keyOf} bars={bars} style={STYLES[p.style]} />
}

const THIRDS = CARDS.find((x) => x.id === 'thirds')!

/** Capstone 4: name a level-2 progression by ear (a wrong name is no fail), then solo over it with the 3rds card. */
function NameThenSolo(props: Common) {
  const s = useSolo()
  const [tonic] = useState(() => weekKey(props.c))
  const [prog] = useState(() => earProgression(2))
  const [solo, setSolo] = useState(false)
  const keyOf = useMemo(() => ({ tonic, mode: 'major' as const }), [tonic])
  const bars = useMemo(() => realize(prog, tonic).map((x) => [x]), [prog, tonic])
  if (!solo)
    return (
      <Page title={`Capstone: ${props.c.title}`}>
        {props.brief}
        <ProgressionAnswer
          tonic={tonic}
          level={2}
          prog={prog}
          auto={props.auto}
          next={{ label: 'Solo over it', run: () => setSolo(true) }}
        />
        <MicOff>The solo after it is recorded, to listen back and grade.</MicOff>
      </Page>
    )
  return (
    <OverBand
      {...props}
      auto
      keyOf={keyOf}
      bars={bars}
      style={STYLES.pop}
      choruses={4}
      line={`${THIRDS.line(s.options)} ${BARS_16}`}
      check={(take) => check('thirds', s.options, take)}
    />
  )
}

/** Capstone 7: an original piece over the Harmony Lab chart; no mic pass, the player's own grade. */
function OwnPiece(props: Common) {
  const h = useHarmony()
  const keyOf = useMemo(() => asKey(h.key), [h.key])
  const bars = useMemo(() => {
    try {
      return realizeBars(parseBars(h.text), numberedFrom(keyOf, h.numbering))
    } catch {
      return []
    }
  }, [h.text, keyOf, h.numbering])
  return (
    <OverBand
      {...props}
      keyOf={keyOf}
      bars={bars}
      style={STYLES[h.style]}
      bpm={h.bpm}
      mute={h.mute}
      line="Play your own piece over your chart, 16 bars or more, then stop the take."
      check={ownPiece}
    />
  )
}
