import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { IN_TUNE_CENTS } from '../../audio/check'
import { startMic, useHeldPitch, useMic } from '../../audio/mic'
import type { BackingConfig, ScheduledBar } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { usePitchTrack } from '../../audio/usePitchTrack'
import { playTake, startRecording, type Recording } from '../../audio/recorder'
import { saveAttempt } from '../../data/db'
import { saveTake, starTake } from '../../data/recordings'
import { Fretboard } from '../../fretboard/Fretboard'
import {
  CARDS,
  barLevels,
  bendTarget,
  cardOptions,
  check,
  motifSteps,
  needs,
  type CardId,
  type CardOptions,
  type CardResult,
} from '../../practice/cards'
import { placeNotes, readout, type Played, type Take } from '../../practice/take'
import type { RealizedChord } from '../../theory/numbers'
import { guideToneLine, holdsShape } from '../../theory/solo'
import type { Key } from '../../theory/types'
import { Actions, Button, Chip, Cross } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { Meter } from '../../ui/Meter'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck, useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
import { endedEarly } from '../capstone/capstones'
import { gateAbove, measureFloor } from '../ear/listen'
import { useBacking } from '../harmony/useBacking'
import { BeatLights, PlayButton } from '../rhythm/parts'
import { usePedal, useRunning } from '../today/running'
import { ask, yourGrade, type Ask, type Graded } from './grade'
import { lane, positionsFor, type Reference } from './lane'
import { PianoRoll } from './PianoRoll'
import { ReadoutView } from './Readout'

/** A card, or free play: no rule, no grade (Create and the free-play day). */
export type SoloCard = CardId | 'free'
const FREE = {
  title: 'Free play',
  line: 'Play a phrase of your own: anything goes.',
}
const NOT_RECORDED = 'Not recorded: the mic was off when the take started.'
const warn = (e: unknown) => console.warn('Could not star the take', e)
const titleOf = (card: SoloCard) => (card === 'free' ? FREE.title : CARDS.find((c) => c.id === card)!.title)

interface Done extends Graded {
  n: number
  card: SoloCard
  item: string
  band: BackingConfig
  take: Take | null
  rec: Recording | null
  result: CardResult | null
  /** One line for Today's time-up card. */
  summary: string
  /** The saved recording's id, once saved (none without the mic). */
  saved: Promise<number | undefined> | null
  starred: boolean
}

/** What a take reports as it ends; `grade` is there while it still needs one (→ got it, ← missed). */
export interface TakeNote {
  summary: string
  /** Answers `ask`; a take with another question left then reports again. */
  grade?: (ok: boolean) => void
  /** What `grade` answers, and the words for ← and → (without it: the plain ones). */
  ask?: Ask
  /** A capstone take's saved recording, to listen back to before grading it. */
  saved?: Promise<number | undefined>
}

/** A capstone's own name and check in place of the card's. Its takes are graded only once recorded (and long enough). */
export interface Goal {
  /** Attempts and takes are saved under it. */
  exercise: string
  title: string
  line: string
  /** The mic can pass a take, never fail it. `gate` is the level a pick had to clear. */
  check: (take: Take, gate: number) => CardResult
  /** What the player answers when the mic hasn't passed it; "How did it go?" without it. */
  question?: string
  /** A take played to its end with the mic off can be graded by hand too (a unit's check; a capstone needs its recording). */
  unrecorded?: boolean
}

const MOTIF_CUES = ['State the idea', 'Repeat it', 'Transpose it', 'Displace it', 'Invert it', 'Extend it']
const AAB_CUES = ['say it', 'rest', 'say it again', 'rest', 'answer', 'rest']
const DYNAMICS_CUES = ['Soft', 'Soft', 'Build', 'Build', 'Build', 'Build', 'Loudest', 'Ease off']
/** What to do in this bar (from 0), for the cards that say so. */
function cueFor(card: SoloCard, index: number) {
  switch (card) {
    case 'space':
      return index % 4 < 2 ? 'PLAY' : 'REST'
    case 'motif':
      return MOTIF_CUES[Math.floor(index / 2) % 6]!
    case 'aab':
      return `Bar ${(index % 12) + 1}: ${AAB_CUES[Math.floor(index / 2) % 6]}`
    case 'dynamics':
      return `Bar ${(index % 8) + 1} of 8: ${DYNAMICS_CUES[index % 8]}`
    default:
      return null
  }
}

function BendMeter({ chord, keyOf }: { chord: RealizedChord; keyOf: Key }) {
  const held = useHeldPitch()
  const picked = usePitchTrack()[0]?.pitch
  const target =
    held && picked !== undefined ? bendTarget(held.midi + held.cents / 100, picked, chord, keyOf) : null
  return (
    <div className="max-w-md">
      <Meter
        value={target?.cents ?? null}
        range={50}
        zone={IN_TUNE_CENTS}
        unit="¢"
        label={target ? `Bend to ${music(target.note)}` : 'Pick a note and bend it up to a chord tone'}
        words={['flat', 'in tune', 'sharp']}
      />
    </div>
  )
}

/**
 * Solo over the band with a card's rule: the neck shows the card's notes for the chord of the moment (the next
 * chord's guide tones a beat early), the mic records the take, and Space stops it for the readout and review.
 * The mic can pass a take; otherwise → got it, ← missed. Driven by props so Today can host it.
 */
export function SoloDrill(props: {
  title: string
  keyOf: Key
  /** The chart, spelled; empty while the chart text doesn't parse. */
  bars: RealizedChord[][]
  band: Omit<BackingConfig, 'bars' | 'onBar'>
  card: SoloCard
  options: CardOptions
  /** 0 = whole neck, 1–5 = the key's pentatonic boxes. */
  position: number
  reference: Reference
  /** Shown above the live panel (the page's card picker). */
  header?: ReactNode
  /** Shown under it (position, labels, band settings). */
  controls?: ReactNode
  /** Each take as it ends, and again once graded (Today shows it on the time-up card and grades it there). */
  onTake?: (t: TakeNote) => void
  /** Start the band on mount (Today). */
  auto?: boolean
  /** The free-play day: Start turns the mic on first (a session's own Start does it for the blocks). */
  startsMic?: boolean
  goal?: Goal
  /** Stop the take by itself after this many passes through the chart. */
  choruses?: number
  /**
   * A lick to work in (Today's Solo block): a take holding its `shape` passes its step as a mic pass;
   * otherwise the lick gets its own → / ← once the card is graded.
   */
  lick?: { title: string; exercise: string; shape: number[] }
  /** Free play on a lick (Today's Create): its scale, its degrees of the key and its place on the neck. */
  vary?: { scale: string; degrees: string[]; window: [number, number] | undefined }
  /** A take starred or unstarred (Today's Create keeps a variation by its star). */
  onStar?: (starred: boolean) => void
}) {
  const { bars, reference, onTake, goal, lick } = props
  const neck = useNeck()
  const latencyMs = useSettings((s) => s.latencyMs)
  const inputId = useSettings((s) => s.inputId)
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  /** The band, key, card, options and mic as they were at Start: a change lands on the next take. */
  const [frozen, setFrozen] = useState<
    (BackingConfig & { keyOf: Key; card: SoloCard; options: CardOptions; mic: boolean }) | null
  >(null)
  const { keyOf, card } = frozen ?? props
  const [played, setPlayed] = useState<ScheduledBar[]>([])
  const [live, setLive] = useState<Played[]>([])
  const [takes, setTakes] = useState<Done[]>([])
  const [shown, setShown] = useState(0)
  const recorder = useRef<ReturnType<typeof startRecording> | null>(null)
  const gate = useRef(0)
  const run = useRef(0)
  const name = (c: SoloCard) => goal?.title ?? titleOf(c)
  const open = (d: Done) => {
    const q = ask(d, lick?.title)
    return q && goal ? { ...q, left: 'Not yet', ...(goal.question && { question: goal.question }) } : q
  }

  const cfg: BackingConfig = frozen ?? {
    ...props.band,
    bars,
    onBar: (b) => b.index >= 0 && setPlayed((p) => [...p, b]),
  }
  const heard = useBacking(playing, cfg)
  const chart = cfg.bars
  const beats = cfg.style.beats
  const positions = useMemo(() => positionsFor(keyOf, chart, neck), [keyOf, chart, neck])
  const window = props.vary ? props.vary.window : positions[props.position]?.window
  const flat = useMemo(() => chart.flat(), [chart])
  const options = frozen?.options ?? cardOptions(props.options, keyOf, flat)
  const line = useMemo(
    () =>
      flat.length
        ? guideToneLine(flat, window ?? positions[1]?.window ?? [neck.capo, neck.capo + 5], neck)
        : [],
    [flat, window, positions, neck],
  )

  // Where the band is, and the next chord when its change is a beat away.
  const spot = heard && heard.bar >= 0 ? heard : null
  const barAt = spot?.bar ?? 0
  const chordAt = spot?.chord ?? 0
  const now = chart[barAt]?.[chordAt]
  // While the band sits its silent bars out, nothing on screen may count them for the player.
  const { silent } = cfg
  const hush =
    spot && silent?.includes(barAt) ? `Bars ${silent[0]! + 1} to ${silent.at(-1)! + 1}: keep the time` : null
  const split = chart[barAt]?.length ?? 1
  const next =
    chordAt + 1 < split ? chart[barAt]![chordAt + 1] : chart[(barAt + 1) % (chart.length || 1)]?.[0]
  const lastBeat = Math.round(((chordAt + 1) * beats) / split) - 1
  const coming = spot && next && next.symbol !== now?.symbol && spot.beat === lastBeat ? next : null
  const flatAt = chart.slice(0, barAt).reduce((s, b) => s + b.length, 0) + chordAt
  const shownLane =
    now && !hush
      ? lane({
          key: keyOf,
          chord: now,
          coming,
          window,
          degrees: props.vary?.degrees,
          card,
          options,
          reference,
          guide: line[flatAt] ?? null,
          nextGuide: line[(flatAt + 1) % (line.length || 1)] ?? null,
          neck,
        })
      : { notes: [], ghosts: [], rings: [] }

  const latency = () => {
    const { ctx } = audio()
    return latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
  }
  const describe = (d: Pick<Done, 'band' | 'card'>) =>
    `${name(d.card)}, ${keyOf.tonic} ${keyOf.mode}, ` +
    `${d.band.bars.map((b) => b.map((c) => c.number).join(' ')).join(' ')}, ${d.band.style.name} ${d.band.bpm} bpm`

  /** Tell Today about the take, with its next open question if there is one. */
  const report = (d: Done) => {
    const q = open(d)
    onTake?.({
      summary: d.summary,
      ...(q && { ask: q, grade: (ok) => answer(d, ok ? 'pass' : 'miss') }),
      ...(q && goal && d.saved && { saved: d.saved }),
    })
  }
  const settle = (d: Done, patch: Partial<Done>) => {
    setTakes((ts) => ts.map((x) => (x.n === d.n ? { ...x, ...patch } : x)))
    report({ ...d, ...patch })
  }

  const saveLick = (d: Done, result: 'pass' | 'miss', source: 'mic' | 'self') =>
    saveAttempt({ exercise: lick!.exercise, item: d.item, result, source, bpm: d.band.bpm }).catch(
      (e: unknown) => console.warn('Could not save the attempt', e),
    )

  const gradeCard = (d: Done, result: 'pass' | 'miss', source: 'mic' | 'self') => {
    // A capstone's passing take is kept (starred), so pruning never drops it.
    const keep = !!goal && result === 'pass' && !!d.saved
    if (keep) void d.saved!.then((id) => void (id !== undefined && starTake(id, true).catch(warn)))
    const ms = d.take ? readout(d.take, placeNotes(d.take)).timingMs : null
    saveAttempt({
      exercise: goal?.exercise ?? `solo-${d.card}`,
      item: d.item,
      result,
      source,
      bpm: d.band.bpm,
      ...(ms !== null && { ms: Math.round(ms) }),
    }).catch((e: unknown) => console.warn('Could not save the attempt', e))
    settle(d, { graded: result, ...(keep && { starred: true }) })
  }

  /** The player's grade, for the take's open question. */
  function answer(d: Done, result: 'pass' | 'miss') {
    if (open(d)?.about !== 'lick') return gradeCard(d, result, 'self')
    void saveLick(d, result, 'self')
    settle(d, { lick: result })
  }

  const start = () => {
    if (!chart.length) return
    const token = ++run.current
    setPlayed([])
    setLive([])
    const mic = useMic.getState().status === 'on'
    setFrozen({ ...cfg, keyOf, card, options, mic })
    setPlaying(true)
    gate.current = 0
    if (!mic) return
    // The quiet moments of the count-in set the level a note must clear (noodling meanwhile doesn't raise it).
    void measureFloor(1000, 0.1).then((floor) => {
      if (run.current !== token) return
      gate.current = gateAbove(floor)
      recorder.current = startRecording(latency(), () => gate.current, setLive)
    })
  }

  // Counted apart from `run`: StrictMode's rehearsed unmount calls a waiting start off, not a running take's recorder.
  const asked = useRef(0)
  // The band waits for the browser's answer. Asked once: with the mic refused, Start is the band alone.
  const begin = () => {
    const { status } = useMic.getState()
    if (!props.startsMic || status === 'on' || status === 'blocked') return start()
    if (status === 'starting') return
    const token = ++asked.current
    void startMic(inputId || undefined).then(() => asked.current === token && startRef.current())
  }

  const stop = () => {
    // A take ends once: its own pass may swap the drill out (a unit's check) before the next render says it is over.
    stopRef.current = () => {}
    const cut = useRunning.getState().paused
    run.current++
    setPlaying(false)
    setFrozen(null)
    const rec = recorder.current?.stop() ?? null
    recorder.current = null
    const t = audio().ctx.currentTime
    const limit = props.choruses ? props.choruses * cfg.bars.length : Infinity
    const bs = played
      .filter((b) => b.time < t && b.index < limit)
      .map(({ index, time, length }) => ({ index, time, length }))
    if (!frozen || !bs.length) return
    // The count-in doesn't count, bar a pickup within one grid step of the first downbeat.
    const from = bs[0]!.time - bs[0]!.length / (frozen.style.beats * frozen.style.steps)
    const take: Take | null = rec && {
      key: keyOf,
      chart: frozen.bars,
      feel: { beats: frozen.style.beats, steps: frozen.style.steps, swing: frozen.style.swing },
      bars: bs,
      notes: rec.notes.filter((n) => n.start >= from),
      frames: rec.frames.filter((f) => f.t >= from),
      timed: latencyMs !== null,
    }
    const checked =
      take && (goal ? goal.check(take, gate.current) : card !== 'free' ? check(card, options, take) : null)
    // Stopped before its last chorus (→, or the block's time-up), the take's check saw only part of it.
    const result = checked && props.choruses ? endedEarly(checked, bs.length, limit) : checked
    const band = {
      bars: frozen.bars,
      style: frozen.style,
      bpm: frozen.bpm,
      mute: frozen.mute,
      ...(frozen.silent && { silent: frozen.silent }),
    }
    const r = take && readout(take, placeNotes(take))
    const lickHeard =
      !!lick &&
      !!take &&
      holdsShape(
        lick.shape,
        take.notes.map((n) => n.midi),
      )
    const d: Done = {
      n: (takes[0]?.n ?? 0) + 1,
      card,
      item: describe({ band, card }),
      band,
      take,
      rec,
      result,
      cut,
      scored: goal ? (rec ? !result?.short : !!goal.unrecorded && bs.length >= limit) : card !== 'free',
      recorded: !!rec,
      graded: null,
      lick: !lick ? null : lickHeard ? 'heard' : 'ask',
      summary:
        (!r
          ? NOT_RECORDED
          : result
            ? `${result.detail}.` +
              // A take of chords holds no single notes to count.
              (r.notes
                ? ` Changes landed ${r.landed.x} of ${r.landed.y}; ` +
                  `beats 1 and 3 on chord tones ${r.strong.chord} of ${r.strong.of}.`
                : '')
            : `${r.notes} notes over ${bs.length} bars, saved.`) +
        (lickHeard ? ` Heard ${lick.title} in it.` : ''),
      saved: null,
      starred: false,
    }
    if (rec && take)
      d.saved = saveTake({
        exercise: goal?.exercise ?? (card === 'free' ? 'create' : `solo-${card}`),
        summary: d.summary,
        audio: rec.audio,
        take: { take, band, latency: rec.latency },
      }).catch((e: unknown) => {
        console.warn('Could not save the take', e)
        return undefined
      })
    setTakes((ts) => [d, ...ts].slice(0, 3))
    setShown(0)
    if (cut) return
    if (lickHeard) void saveLick(d, 'pass', 'mic')
    if (result?.pass) gradeCard(d, 'pass', 'mic')
    else report(d)
  }

  // Today ends a block by unmounting the drill, and pauses it by hiding it: finish the take so its readout shows
  // (cut short by a pause, it isn't graded).
  const stopRef = useRef(stop)
  useEffect(() => {
    // Not playing: leaving only calls off a start still waiting for the mic.
    stopRef.current = playing ? stop : () => void asked.current++
  })
  useEffect(() => () => stopRef.current(), [])

  // The take's last pass through the chart is over: stop it, as → would.
  const over = !!props.choruses && !!heard && heard.index >= props.choruses * chart.length
  useEffect(() => {
    if (over) stopRef.current()
  }, [over])

  const latest = takes[0]
  const waiting = !playing && latest ? open(latest) : null
  // On a 2-button pedal → starts a take, stops it, then grades it "got it"; ← grades it "missed".
  useKeys({
    ' ': () => (playing ? stop() : begin()),
    ArrowRight: () => (playing ? stop() : waiting ? answer(latest!, 'pass') : begin()),
    ...(waiting && { ArrowLeft: () => answer(latest!, 'miss') }),
  })
  usePedal(waiting?.left, playing ? 'Stop' : (waiting?.right ?? 'Start'))
  const startRef = useRef(start)
  useEffect(() => {
    startRef.current = start
  })
  // Once per mount: Today's pause hides the drill (cutting the take short), and on resume → starts a new one.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!props.auto || autoStarted.current) return
    autoStarted.current = true
    startRef.current()
  }, [props.auto])

  const index = spot?.index ?? -1
  const cue =
    !spot || !playing ? null : silent ? (hush ?? `Bar ${barAt + 1} of ${chart.length}`) : cueFor(card, index)
  const liveBars = played.filter((b) => b.index <= index)
  const liveTake: Take | null =
    playing && micOn && frozen?.mic && liveBars.length
      ? {
          key: keyOf,
          chart: frozen.bars,
          feel: { beats, steps: frozen.style.steps, swing: frozen.style.swing },
          bars: liveBars,
          notes: live.filter(
            (n) => n.start >= liveBars[0]!.time - liveBars[0]!.length / (beats * frozen.style.steps),
          ),
          frames: [],
          timed: latencyMs !== null,
        }
      : null
  const view = takes[shown]
  const missing = card !== 'free' && needs(card, keyOf, flat)

  return (
    <Page
      title={props.title}
      board={
        <Fretboard
          notes={shownLane.notes}
          ghosts={shownLane.ghosts}
          rings={shownLane.rings}
          window={window}
          label={
            hush ??
            (now
              ? `${now.symbol}: notes for ${name(card)}` +
                (coming ? `; next, ${coming.symbol}, shown faded` : '')
              : 'No chart yet')
          }
          caption={
            hush ??
            (!now
              ? 'No chart yet'
              : card === 'free'
                ? music(props.vary?.scale ?? `${keyOf.tonic} ${keyOf.mode} pentatonic`)
                : `${music(now.symbol)} · ${music(name(card))}` +
                  (coming ? ` · next ${music(coming.symbol)}, faded` : ''))
          }
        />
      }
    >
      {/* A small screen has no room for a goal's task beside its take. */}
      <div className={goal && playing ? 'contents phone:hidden short:hidden' : 'contents'}>
        {props.header}
      </div>
      <section aria-label="Now playing" className="flex flex-col gap-4">
        {/* Before a goal's take a phone has its task to show, and Start: the first chord is on the neck too. */}
        <div
          className={`flex flex-wrap items-end gap-x-8 gap-y-3 ${goal && !playing ? 'phone:hidden short:hidden' : ''}`}
        >
          <div className="min-w-24">
            <p className="text-sm font-semibold text-muted">{heard?.index === -1 ? 'Count-in' : 'Now'}</p>
            <p className="text-display font-extrabold">{now && !hush ? music(now.symbol) : '–'}</p>
          </div>
          <div className="min-w-20">
            <p className="text-sm font-semibold text-muted">Next</p>
            <p className="text-3xl font-extrabold text-muted">{next && !hush ? music(next.symbol) : '–'}</p>
          </div>
          <BeatLights beats={beats} click={hush ? null : heard} accent={false} silent={() => !!hush} />
        </div>
        {cue && (
          <p className={`text-4xl font-extrabold ${silent ? 'phone:text-2xl' : ''}`} aria-live="polite">
            {cue}
          </p>
        )}
        <p className="text-lg">
          {music(
            goal?.line ??
              (card === 'free'
                ? FREE.line + (micOn ? ' Each take is saved.' : '')
                : CARDS.find((c) => c.id === card)!.line(options, flat)),
          )}
        </p>
        {!goal && missing && (
          <p className="text-lg font-semibold">
            This card needs {missing}: the mic has nothing to check over this one.
          </p>
        )}
        {card === 'bends' && now && micOn && <BendMeter chord={now} keyOf={keyOf} />}
        <PlayButton
          variant={waiting ? 'secondary' : 'primary'}
          size="lg"
          kbd={waiting ? ' ' : 'ArrowRight'}
          playing={playing}
          onClick={playing ? stop : begin}
          className="self-start phone:self-stretch"
        />
        {!chart.length && (
          <p className="flex items-center gap-2 text-base font-semibold">
            <Cross className="size-4 shrink-0" />
            The chart doesn’t read: fix it on the Harmony page.
          </p>
        )}
        <MicOff>Turn the mic on for the readout and review. The band and the neck run without it.</MicOff>
        {micOn && (
          <p className="text-base text-muted">
            {frozen && !frozen.mic
              ? 'The mic joins on the next take.'
              : 'Headphones help: through the speaker the mic also hears the band.'}
          </p>
        )}
        {liveTake && !silent && (
          <ReadoutView r={readout(liveTake, placeNotes(liveTake))} timed={liveTake.timed} />
        )}
      </section>

      {!playing && takes.length > 1 && (
        <div role="group" aria-label="Takes" className="flex flex-wrap gap-1.5">
          {takes.map((d, i) => (
            <Chip
              key={d.n}
              state={i === shown ? 'selected' : 'idle'}
              aria-pressed={i === shown}
              onClick={() => setShown(i)}
            >
              Take {d.n}
            </Chip>
          ))}
        </div>
      )}
      {!playing && view && (
        <Review
          d={view}
          goal={goal}
          lick={lick?.title}
          open={open(view)}
          onGrade={(r) => answer(view, r)}
          onStar={(starred) => {
            props.onStar?.(starred)
            setTakes((ts) => ts.map((x) => (x.n === view.n ? { ...x, starred } : x)))
            void view.saved?.then((id) => {
              if (id !== undefined) void starTake(id, starred)
            })
          }}
        />
      )}
      {props.controls}
    </Page>
  )
}

function Review(props: {
  d: Done
  goal?: Goal
  lick?: string
  /** What it still asks. */
  open: Ask | null
  onGrade: (r: 'pass' | 'miss') => void
  onStar: (starred: boolean) => void
}) {
  const { d, goal, open, onGrade } = props
  // The review mounts as a take ends: bring its question out from under the fold (or the neck).
  const asking = useRef<HTMLDivElement>(null)
  useEffect(() => {
    asking.current?.scrollIntoView({ block: 'nearest' }) // in braces: newer Chrome returns a promise here
  }, [])
  const placed = d.take ? placeNotes(d.take) : []
  const title = goal?.title ?? titleOf(d.card)
  const motif = d.card === 'motif' && d.take ? motifSteps(d.take, placed).motif : []
  const levels = d.card === 'dynamics' && d.take ? barLevels(d.take).slice(0, 8) : []
  const softest = Math.min(...levels.filter(Number.isFinite))
  return (
    <section aria-label={`Take ${d.n}`} className="flex flex-col gap-4 border-t border-ink pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">
          Take {d.n} · {title}
        </h2>
        {d.saved && (
          <Button
            size="sm"
            aria-pressed={d.starred}
            icon={<Icon name={d.starred ? 'star-filled' : 'star'} />}
            onClick={() => props.onStar(!d.starred)}
          >
            {d.starred ? 'Starred: kept' : 'Star to keep'}
          </Button>
        )}
      </div>
      {!d.recorded && !goal && <p className="text-base text-muted">{NOT_RECORDED}</p>}
      <div className="flex flex-col gap-4" role="status">
        {d.card === 'free' && !goal ? null : d.cut ? (
          <Verdict kind="info" size="lg" title="Cut short by the pause" detail="Not graded" />
        ) : d.graded ? (
          <Verdict
            kind={d.graded}
            size="lg"
            title={d.result?.pass ? 'Heard it' : yourGrade(d.graded, goal && 'not yet')}
            detail={d.result ? music(`${d.result.detail} · saved`) : 'Saved'}
          />
        ) : !d.scored ? (
          <Verdict
            kind="info"
            size="lg"
            title={d.result ? 'Too short to grade' : 'Not recorded'}
            detail={d.result?.detail ?? 'Turn the mic on to record a take and grade it.'}
          />
        ) : (
          d.result && (
            // A capstone the mic can't judge (no pass by design, or not calibrated) is the player's call.
            <Verdict
              kind={goal && d.result.self ? 'info' : 'unsure'}
              size="lg"
              title={goal && d.result.self ? 'Listen back' : 'Not sure'}
              detail={music(d.result.detail)}
            />
          )
        )}
        {d.lick && d.lick !== 'ask' && (
          <Verdict
            kind={d.lick === 'miss' ? 'miss' : 'pass'}
            size="lg"
            title={d.lick === 'heard' ? 'Heard it' : yourGrade(d.lick)}
            detail={`${props.lick} · saved`}
          />
        )}
        {open && (
          <div ref={asking} className="flex flex-col gap-4">
            <p className="text-lg">{open.question}</p>
            <Actions>
              <Button kbd="ArrowLeft" onClick={() => onGrade('miss')}>
                {open.left}
              </Button>
              <Button variant="primary" kbd="ArrowRight" onClick={() => onGrade('pass')}>
                {open.right}
              </Button>
            </Actions>
          </div>
        )}
      </div>
      {motif.length > 0 && (
        <p className="text-lg">
          Your motif: <b className="font-extrabold">{music(motif.map((p) => p.keyDegree).join(' '))}</b>
        </p>
      )}
      {levels.length > 0 && (
        <p className="text-lg tabular-nums">
          Level by bar, dB over your softest:{' '}
          {levels.map((l) => (Number.isFinite(l) ? Math.round(l - softest) : '–')).join(' · ')}
        </p>
      )}
      {d.take && placed.length > 0 && <ReadoutView r={readout(d.take, placed)} timed={d.take.timed} />}
      {d.take && d.rec && placed.length > 0 && (
        <PianoRoll take={d.take} placed={placed} rec={d.rec} band={d.band} />
      )}
      {d.take && d.rec && !placed.length && (
        <>
          <p className="text-base text-muted">The mic heard no single notes in this take.</p>
          <ListenBack take={d.take} rec={d.rec} band={d.band} />
        </>
      )}
    </section>
  )
}

/** The take with the band re-played under it, from its first bar (the piano roll's playback, without the roll). */
function ListenBack(props: { take: Take; rec: Recording; band: BackingConfig }) {
  const handle = useRef<{ stop: () => void } | null>(null)
  const [on, setOn] = useState(false)
  const stop = () => {
    handle.current?.stop()
    handle.current = null
    setOn(false)
  }
  useEffect(() => () => handle.current?.stop(), [])
  const play = () => {
    const bar = props.take.bars[0]!
    handle.current = playTake(props.rec, props.band, bar, stop)
    setOn(true)
  }
  return (
    <Actions>
      <Button icon={<Icon name={on ? 'stop' : 'play'} />} onClick={on ? stop : play}>
        {on ? 'Stop playback' : 'Listen back'}
      </Button>
    </Actions>
  )
}
