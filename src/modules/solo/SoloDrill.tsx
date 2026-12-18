import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Note } from 'tonal'
import { useHeldPitch, useMic } from '../../audio/mic'
import type { BackingConfig, ScheduledBar } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { startRecording, type Recording } from '../../audio/recorder'
import { saveAttempt } from '../../data/db'
import { saveTake, starTake } from '../../data/recordings'
import { Fretboard } from '../../fretboard/Fretboard'
import {
  CARDS,
  barLevels,
  bendTarget,
  check,
  motifSteps,
  type CardId,
  type CardOptions,
  type CardResult,
} from '../../practice/cards'
import { placeNotes, readout, type Played, type Take } from '../../practice/take'
import type { RealizedChord } from '../../theory/numbers'
import { guideToneLine } from '../../theory/solo'
import type { Key } from '../../theory/types'
import { Page } from '../../ui/Page'
import { useNeck, useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { CentsMeter } from '../ear/CentsMeter'
import { gateAbove, measureFloor } from '../ear/listen'
import { useBacking } from '../harmony/useBacking'
import { PlayButton, button } from '../rhythm/parts'
import { lane, positionsFor, type Reference } from './lane'
import { PianoRoll } from './PianoRoll'
import { ReadoutView } from './Readout'

/** A card, or free play: no rule, no grade (Create and the free-play day). */
export type SoloCard = CardId | 'free'
const FREE = {
  title: 'Free play',
  line: 'Play a phrase of your own: anything goes. Each take is saved.',
}
const titleOf = (card: SoloCard) => (card === 'free' ? FREE.title : CARDS.find((c) => c.id === card)!.title)

interface Done {
  n: number
  card: SoloCard
  item: string
  band: BackingConfig
  take: Take | null
  rec: Recording | null
  result: CardResult | null
  graded: 'pass' | 'miss' | null
  /** One line for Today's time-up card. */
  summary: string
  /** The saved recording's id, once saved (none without the mic). */
  saved: Promise<number | undefined> | null
  starred: boolean
}

/** What a take reports as it ends; `grade` is there while it still needs one (→ got it, ← missed). */
export interface TakeNote {
  summary: string
  grade?: (ok: boolean) => void
}

const MOTIF_CUES = ['State the idea', 'Repeat it', 'Transpose it', 'Displace it', 'Invert it', 'Extend it']
const DYNAMICS_CUES = ['Soft', 'Soft', 'Build', 'Build', 'Build', 'Build', 'Loudest', 'Ease off']

function BendMeter({ chord, keyOf }: { chord: RealizedChord; keyOf: Key }) {
  const held = useHeldPitch()
  const target = held && bendTarget(held.midi + held.cents / 100, chord, keyOf)
  return (
    <div className="min-w-56 flex-1">
      <p className="text-sm text-muted">
        {target ? `Bend to ${Note.pitchClass(Note.fromMidiSharps(target.midi))}` : 'Bend to a chord tone'}
      </p>
      <CentsMeter cents={target?.cents ?? null} idle="Pick a note and bend it up to a chord tone." />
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
}) {
  const { keyOf, bars, card, options, reference, onTake } = props
  const neck = useNeck()
  const latencyMs = useSettings((s) => s.latencyMs)
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  /** The band as it was at Start: a take keeps its chart and tempo. */
  const [frozen, setFrozen] = useState<BackingConfig | null>(null)
  const [played, setPlayed] = useState<ScheduledBar[]>([])
  const [live, setLive] = useState<Played[]>([])
  const [takes, setTakes] = useState<Done[]>([])
  const [shown, setShown] = useState(0)
  const recorder = useRef<ReturnType<typeof startRecording> | null>(null)
  const run = useRef(0)

  const cfg: BackingConfig = frozen ?? {
    ...props.band,
    bars,
    onBar: (b) => b.index >= 0 && setPlayed((p) => [...p, b]),
  }
  const heard = useBacking(playing, cfg)
  const chart = cfg.bars
  const beats = cfg.style.beats
  const positions = useMemo(() => positionsFor(keyOf, chart, neck), [keyOf, chart, neck])
  const window = positions[props.position]?.window
  const flat = useMemo(() => chart.flat(), [chart])
  const line = useMemo(
    () => (flat.length ? guideToneLine(flat, window ?? positions[1]?.window ?? [0, 5], neck) : []),
    [flat, window, positions, neck],
  )

  // Where the band is, and the next chord when its change is a beat away.
  const spot = heard && heard.bar >= 0 ? heard : null
  const barAt = spot?.bar ?? 0
  const chordAt = spot?.chord ?? 0
  const now = chart[barAt]?.[chordAt]
  const split = chart[barAt]?.length ?? 1
  const next =
    chordAt + 1 < split ? chart[barAt]![chordAt + 1] : chart[(barAt + 1) % (chart.length || 1)]?.[0]
  const lastBeat = Math.round(((chordAt + 1) * beats) / split) - 1
  const coming = spot && next && next.symbol !== now?.symbol && spot.beat === lastBeat ? next : null
  const flatAt = chart.slice(0, barAt).reduce((s, b) => s + b.length, 0) + chordAt
  const shownLane = now
    ? lane({
        key: keyOf,
        chord: now,
        coming,
        window,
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
    `${titleOf(d.card)}, ${keyOf.tonic} ${keyOf.mode}, ` +
    `${d.band.bars.map((b) => b.map((c) => c.number).join(' ')).join(' ')}, ${d.band.style.name} ${d.band.bpm} bpm`

  const grade = (d: Done, result: 'pass' | 'miss', source: 'mic' | 'self') => {
    setTakes((ts) => ts.map((x) => (x.n === d.n ? { ...x, graded: result } : x)))
    onTake?.({ summary: d.summary })
    const ms = d.take ? readout(d.take, placeNotes(d.take)).timingMs : null
    saveAttempt({
      exercise: `solo-${d.card}`,
      item: d.item,
      result,
      source,
      bpm: d.band.bpm,
      ...(ms !== null && { ms: Math.round(ms) }),
    }).catch((e: unknown) => console.warn('Could not save the attempt', e))
  }

  const start = () => {
    if (!chart.length) return
    const token = ++run.current
    setPlayed([])
    setLive([])
    setFrozen(cfg)
    setPlaying(true)
    if (!micOn) return
    // The quiet moments of the count-in set the level a note must clear (noodling meanwhile doesn't raise it).
    void measureFloor(1000, 0.1).then((floor) => {
      if (run.current !== token) return
      recorder.current = startRecording(latency(), () => gateAbove(floor), setLive)
    })
  }

  const stop = () => {
    run.current++
    setPlaying(false)
    setFrozen(null)
    const rec = recorder.current?.stop() ?? null
    recorder.current = null
    const t = audio().ctx.currentTime
    const bs = played.filter((b) => b.time < t).map(({ index, time, length }) => ({ index, time, length }))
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
    const result = take && card !== 'free' ? check(card, options, take) : null
    const band = { bars: frozen.bars, style: frozen.style, bpm: frozen.bpm, mute: frozen.mute }
    const r = take && readout(take, placeNotes(take))
    const d: Done = {
      n: (takes[0]?.n ?? 0) + 1,
      card,
      item: describe({ band, card }),
      band,
      take,
      rec,
      result,
      graded: null,
      summary: !r
        ? 'The mic heard no notes in this take.'
        : result
          ? `${result.detail}. Changes landed ${r.landed.x} of ${r.landed.y}; ` +
            `beats 1 and 3 on chord tones ${r.strong.chord} of ${r.strong.of}.`
          : `${r.notes} notes over ${bs.length} bars, saved.`,
      saved: null,
      starred: false,
    }
    if (rec && take)
      d.saved = saveTake({
        exercise: card === 'free' ? 'create' : `solo-${card}`,
        summary: d.summary,
        audio: rec.audio,
        take: { take, band, latency: rec.latency },
      }).catch((e: unknown) => {
        console.warn('Could not save the take', e)
        return undefined
      })
    setTakes((ts) => [d, ...ts].slice(0, 3))
    setShown(0)
    if (card === 'free') onTake?.({ summary: d.summary })
    else if (result?.pass) grade(d, 'pass', 'mic')
    else onTake?.({ summary: d.summary, grade: (ok) => grade(d, ok ? 'pass' : 'miss', 'self') })
  }

  // Today ends a block by unmounting the drill, and pauses it by hiding it: finish the take so its readout shows.
  const stopRef = useRef(stop)
  useEffect(() => {
    stopRef.current = playing ? stop : () => {}
  })
  useEffect(() => () => stopRef.current(), [])

  const latest = takes[0]
  const waiting = !playing && latest && !latest.graded && latest.card !== 'free'
  // On a 2-button pedal → starts a take, stops it, then grades it "got it"; ← grades it "missed".
  useKeys({
    ' ': () => (playing ? stop() : start()),
    ArrowRight: () => (playing ? stop() : waiting ? grade(latest, 'pass', 'self') : start()),
    ...(waiting && { ArrowLeft: () => grade(latest, 'miss', 'self') }),
  })
  const startRef = useRef(start)
  useEffect(() => {
    startRef.current = start
  })
  // Once per mount: Today's pause hides the drill (stopping the take), and on resume the take waits to be
  // graded or retaken.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!props.auto || autoStarted.current) return
    autoStarted.current = true
    startRef.current()
  }, [props.auto])

  const index = spot?.index ?? -1
  const cue =
    !spot || !playing
      ? null
      : card === 'space'
        ? index % 4 < 2
          ? 'PLAY'
          : 'REST'
        : card === 'motif'
          ? MOTIF_CUES[Math.floor(index / 2) % 6]
          : card === 'dynamics'
            ? `Bar ${(index % 8) + 1} of 8: ${DYNAMICS_CUES[index % 8]}`
            : null
  const liveBars = played.filter((b) => b.index <= index)
  const liveTake: Take | null =
    playing && micOn && frozen && liveBars.length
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
            now
              ? `${now.symbol}: notes for ${titleOf(card)}` +
                (coming ? `; next, ${coming.symbol}, shown faded` : '')
              : 'No chart yet'
          }
        />
      }
    >
      {props.header}
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PlayButton playing={playing} onClick={playing ? stop : start} />
          <div>
            <p className="text-sm text-muted">{heard?.index === -1 ? 'Count-in' : 'Now'}</p>
            <p className="text-5xl font-semibold">{now?.symbol ?? '–'}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Next</p>
            <p className="text-3xl text-muted">{next?.symbol ?? '–'}</p>
          </div>
          <div className="flex items-center gap-2" aria-hidden>
            {Array.from({ length: beats }, (_, b) => (
              <span
                key={b}
                className={`size-5 rounded-full border-2 ${heard?.beat === b ? 'border-accent bg-accent' : 'border-line'}`}
              />
            ))}
          </div>
          {cue && (
            <p className="text-4xl font-bold tracking-wide text-accent" aria-live="polite">
              {cue}
            </p>
          )}
        </div>
        <p className="text-lg">
          {card === 'free' ? FREE.line : CARDS.find((c) => c.id === card)!.line(options)}
        </p>
        {card === 'bends' && now && micOn && <BendMeter chord={now} keyOf={keyOf} />}
        {!micOn ? (
          <p className="text-base text-muted">
            Turn the mic on for the readout and review. The band and the neck run without it.
          </p>
        ) : (
          <p className="text-base text-muted">
            Headphones help: through the speaker the mic also hears the band.
          </p>
        )}
        {!chart.length && (
          <p className="text-base text-accent">The chart doesn’t read: fix it on the Harmony page.</p>
        )}
        {liveTake && <ReadoutView r={readout(liveTake, placeNotes(liveTake))} timed={liveTake.timed} />}
      </section>

      {!playing && view && (
        <Review
          d={view}
          onGrade={(r) => grade(view, r, 'self')}
          onStar={(starred) => {
            setTakes((ts) => ts.map((x) => (x.n === view.n ? { ...x, starred } : x)))
            void view.saved?.then((id) => {
              if (id !== undefined) void starTake(id, starred)
            })
          }}
        />
      )}
      {!playing && takes.length > 1 && (
        <div role="group" aria-label="Takes" className="flex flex-wrap gap-2">
          {takes.map((d, i) => (
            <button
              key={d.n}
              type="button"
              aria-pressed={i === shown}
              onClick={() => setShown(i)}
              className={`${button} ${i === shown ? 'border-accent' : ''}`}
            >
              Take {d.n}
            </button>
          ))}
        </div>
      )}
      {props.controls}
    </Page>
  )
}

function Review(props: {
  d: Done
  onGrade: (r: 'pass' | 'miss') => void
  onStar: (starred: boolean) => void
}) {
  const { d, onGrade } = props
  const placed = d.take ? placeNotes(d.take) : []
  const title = titleOf(d.card)
  const motif = d.card === 'motif' && d.take ? motifSteps(d.take, placed).motif : []
  const levels = d.card === 'dynamics' && d.take ? barLevels(d.take).slice(0, 8) : []
  const softest = Math.min(...levels.filter(Number.isFinite))
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">
          Take {d.n} · {title}
        </h2>
        {d.saved && (
          <button
            type="button"
            aria-pressed={d.starred}
            className={`${button} ${d.starred ? 'border-accent text-accent' : ''}`}
            onClick={() => props.onStar(!d.starred)}
          >
            <span aria-hidden>{d.starred ? '★' : '☆'} </span>
            {d.starred ? 'Starred: kept' : 'Star to keep'}
          </button>
        )}
      </div>
      {d.result && <p className="text-lg">{d.result.detail}</p>}
      {d.card === 'free' ? null : d.graded ? (
        <p className="text-lg text-muted">
          Saved: {d.graded === 'pass' ? 'got it' : 'missed'}
          {d.result?.pass ? ' (the mic heard it)' : ''}.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-lg">How did it go?</p>
          <button type="button" className={button} onClick={() => onGrade('pass')}>
            Got it (→)
          </button>
          <button type="button" className={button} onClick={() => onGrade('miss')}>
            Missed (←)
          </button>
        </div>
      )}
      {motif.length > 0 && <p className="text-lg">Your motif: {motif.map((p) => p.keyDegree).join(' ')}</p>}
      {levels.length > 0 && (
        <p className="text-lg tabular-nums">
          Level by bar, dB over your softest:{' '}
          {levels.map((l) => (Number.isFinite(l) ? Math.round(l - softest) : '–')).join(' · ')}
        </p>
      )}
      {d.take && <ReadoutView r={readout(d.take, placed)} timed={d.take.timed} />}
      {d.take && d.rec && placed.length > 0 && (
        <PianoRoll take={d.take} placed={placed} rec={d.rec} band={d.band} />
      )}
      {d.take && !placed.length && (
        <p className="text-base text-muted">The mic heard no notes in this take.</p>
      )}
    </section>
  )
}
