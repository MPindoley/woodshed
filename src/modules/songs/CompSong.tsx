import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMic } from '../../audio/mic'
import { STYLES, type StyleId } from '../../audio/styles'
import { playedSong } from '../../data/songs'
import { compSpans, type CompRun, type CompWork } from '../../practice/comp'
import { chordSymbol } from '../../theory/chords'
import { compShapes, type ShapeKind } from '../../theory/comp-shapes'
import { barTicks, guitarOf, playOrder, QUARTER, timeline, type Song } from '../../theory/song'
import { chart } from '../../theory/voicings'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { CaptionedNeck } from '../chord-lab/parts'
import { numberedFrom, useHarmony } from '../harmony/store'
import { BeatLights, BpmControl, CalibrateLink } from '../rhythm/parts'
import { yourGrade } from '../solo/grade'
import { usePedal } from '../today/running'
import { useLadder } from '../today/useAdaptive'
import { CompBars } from './CompBars'
import { barWords, beatOf, loopOrder, type Loop } from './loop'
import { SongChart } from './SongChart'
import { useArrival } from './useArrival'
import { heardWords, useCompTake, type CompDone } from './useCompTake'

const KINDS: readonly (readonly [ShapeKind, string])[] = [
  ['open', 'Open and barre'],
  ['triads', 'Triads'],
  ['shells', 'Shells'],
]

/** "Comp this chart": play its chords along with the band; the mic hears each chord and the time. */
export function CompSong(props: { song: Song; range: Loop; onDone: () => void }) {
  const { song } = props
  const [bpm, setBpm] = useLadder(`comp-${song.id}`, Math.round(song.bpm / beatOf(song.bars[0]!.time)))
  // A file has no band of its own: one that fits its meter.
  const style: StyleId = song.style ?? (beatOf(song.bars[0]!.time) > 1 ? 'pop68' : 'pop')
  const banded = useMemo(() => ({ ...song, style }), [song, style])
  // Wait for the ladder's tempo.
  return bpm === null ? (
    <Page title={`Comp: ${song.title}`}>{null}</Page>
  ) : (
    <Comp {...props} song={banded} bpm={bpm} onBpm={setBpm} />
  )
}

/** What to work on, in one line. */
function Work({ work }: { work: CompWork }) {
  switch (work.on) {
    case 'silence':
      return 'The mic heard no strums. Move it closer to the guitar or the amp, or turn the input up.'
    case 'band':
      return 'The mic hears the band too, so it can’t judge your time. With headphones it can.'
    case 'latency':
      return (
        <>
          The mic can’t judge your time until the latency is calibrated. <CalibrateLink />
        </>
      )
    case 'chord':
      return (
        <>
          Work on the <ChordName {...work.chord} />: the mic wasn’t sure of it. Let every string ring.
        </>
      )
    case 'late':
      return (
        <>
          Work on the changes to the <ChordName {...work.chord} />: they came about {work.ms} ms late. Let go
          of the chord before a little sooner.
        </>
      )
    case 'rush':
      return `Your changes came about ${-work.ms} ms ahead of the band. Listen for the bass and land with it.`
    case 'drag':
      return `Your changes came about ${work.ms} ms behind the band. Start moving a little sooner.`
    case 'uneven':
      return 'The chords are there; the strums wander around the beat. Try fewer strums, or a slower tempo.'
  }
}

const ChordName = ({ number, symbol }: { number: string; symbol: string }) => (
  <>
    <NumberLabel label={number} /> ({music(symbol)})
  </>
)

/** A long name is set smaller: the chord after it keeps its place, and nothing moves. The longest are F#m7b5/Bb and b7maj9/b3. */
const fit = (name: string, sizes: readonly [string, string, string]) =>
  sizes[name.length > 7 ? 2 : name.length > 4 ? 1 : 0]

/** A chord's number and its shape on the neck; without a number, the line keeps its room. */
const Where = ({ number, shape }: { number: string | null; shape: string }) => (
  <p className="flex min-h-10 items-baseline gap-2.5 whitespace-nowrap">
    {number && (
      <>
        <span className={`font-extrabold ${fit(number, ['text-3xl', 'text-2xl', 'text-base'])}`}>
          <NumberLabel label={number} />
        </span>
        <span className="text-xl">{shape}</span>
      </>
    )}
  </p>
)

function Result({ done }: { done: CompDone }) {
  const { result, graded, bpm } = done
  const detail = result ? heardWords(result) : `The mic was off. ${bpm} bpm`
  return (
    <>
      <Verdict
        kind={graded ?? (result ? 'unsure' : 'info')}
        size="lg"
        title={
          result?.pass ? 'Heard it' : graded ? yourGrade(graded, 'not yet') : result ? 'Not sure' : 'Run over'
        }
        detail={`${detail}${graded ? ' · saved' : ''}`}
      />
      {result?.work && (
        <p className="max-w-3xl text-lg">
          <Work work={result.work} />
        </p>
      )}
      {!graded && <p className="text-lg">How did it go?</p>}
    </>
  )
}

function Comp(props: {
  song: Song & { style: StyleId }
  range: Loop
  bpm: number
  onBpm: (bpm: number) => void
  onDone: () => void
}) {
  const { song, range, bpm } = props
  const [from, to] = range
  const full = Math.round(song.bpm / beatOf(song.bars[0]!.time))
  const own = useNeck()
  /** The neck as the song's guitar has it, as on the song's page. */
  const neck = useMemo(() => {
    const { capo = own.capo, tuning = own.tuning } = song.tracks[guitarOf(song)] ?? {}
    return { ...own, capo, tuning: tuning.strings.length === 6 ? tuning : own.tuning }
  }, [own, song])
  const micOn = useMic((m) => m.status === 'on')
  const numbering = useHarmony((h) => h.numbering)
  const [kind, setKind] = useState<ShapeKind>('open')
  const whole = from === 0 && to === song.bars.length
  const order = useMemo(
    () => (whole ? playOrder(song.bars) : loopOrder(song.bars, [from, to])),
    [song, whole, from, to],
  )
  const key = useMemo(() => numberedFrom(song.key, numbering), [song, numbering])
  const where = whole ? 'the whole song' : barWords([from, to])

  /** The run as written, from 0 s at the song's own tempo: what to show where the band is. */
  const plan = useMemo(() => {
    const line = timeline(song, order)
    const bars: CompRun['bars'] = line.map(({ start, length }, index) => ({ index, time: start, length }))
    return { line, spans: compSpans({ song, order, bars, style: STYLES[song.style], from: key }) }
  }, [song, order, key])
  const { spans } = plan
  const shapes = useMemo(() => compShapes(spans, kind, neck), [spans, kind, neck])

  const take = useCompTake({
    song,
    order,
    bpm,
    from: key,
    exercise: `comp-${song.id}`,
    item: `${song.title}, ${where}, at ${bpm} bpm`,
  })
  const { spot, running, listening, done } = take

  // Where the band is: the chord that sounds, the one after it, and whether its change is a beat away.
  const live = running || listening ? spot : null
  const step = live ? live.step : null
  const beatTicks = QUARTER * beatOf(song.bars[order[Math.max(0, step ?? 0)] ?? 0]!.time)
  const bar = live && live.step >= 0 ? plan.line[live.step] : undefined
  const now = bar ? bar.start + live!.tick * bar.tick + 1e-6 : -1
  const at = Math.max(
    0,
    spans.findLastIndex((s) => s.start <= now),
  )
  const cur = spans[at]
  const next = spans[at + 1]
  const rests = !!bar && !!cur && now >= cur.end
  const coming = bar && next && (rests || next.start - now <= beatTicks * bar.tick) ? next : undefined
  const place = (i: number) =>
    chart(
      { frets: [6, 5, 4, 3, 2, 1].map((s) => shapes[i]?.find((n) => n.string === s)?.fret ?? null) },
      neck.capo,
    )

  const start = () => {
    playedSong(song.id)
    take.start()
  }
  const asking = !running && !!done && !done.graded
  const right = running
    ? { label: 'Stop', go: take.stop }
    : asking
      ? { label: 'Got it', go: () => take.grade(true) }
      : { label: done ? 'Play it again' : 'Start', go: start }
  const left = running
    ? undefined
    : asking
      ? { label: 'Not yet', go: () => take.grade(false) }
      : { label: 'Back', go: props.onDone }
  useKeys({
    ' ': running ? take.stop : start,
    ArrowRight: right.go,
    ...(left && { ArrowLeft: left.go }),
  })
  usePedal(left?.label, right.label)

  // A run that starts or ends puts its first line in view, whatever he had scrolled to.
  const top = useArrival<HTMLElement>()
  useEffect(() => {
    if (running || done) top.current?.scrollIntoView({ block: 'nearest' })
  }, [top, running, done])

  if (!cur)
    return (
      <Page title={`Comp: ${song.title}`}>
        <section className="flex flex-col items-start gap-4">
          <p className="text-lg">These bars have no chords to comp. Pick some that have.</p>
          <Button variant="primary" size="lg" onClick={props.onDone}>
            Back to the song
          </Button>
        </section>
      </Page>
    )

  // The shapes leave a slash bass to the band: G/B is a G.
  const onNeck = cur.bass
    ? `${chordSymbol(cur.root, cur.quality)} ${place(at)}, the band has the ${cur.bass}`
    : place(at)

  // Its lines and columns hold their places whatever the chords are called, so nothing moves while he reads.
  const sounding: ReactNode = (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-3 phone:grid phone:grid-cols-2 phone:gap-x-3">
      <div className="min-w-60 phone:min-w-0">
        <p className="text-sm font-semibold text-muted tabular-nums">
          {step === null || step < 0 ? 'Count-in' : `Bar ${step + 1} of ${order.length}`}
        </p>
        <p className="flex h-13 items-center font-extrabold whitespace-nowrap">
          <span
            className={rests ? 'text-display' : fit(cur.symbol, ['text-display', 'text-4xl', 'text-3xl'])}
          >
            {rests ? 'N.C.' : music(cur.symbol)}
          </span>
        </p>
        <Where number={rests ? null : cur.number} shape={place(at)} />
      </div>
      <div className="min-w-32 text-muted phone:min-w-0">
        <p className="text-sm font-semibold">Next</p>
        <p className="flex h-9 items-center font-extrabold whitespace-nowrap">
          <span className={fit(next?.symbol ?? '', ['text-3xl', 'text-2xl', 'text-xl'])}>
            {next ? music(next.symbol) : '–'}
          </span>
        </p>
        <Where number={next ? next.number : null} shape={next ? place(at + 1) : ''} />
      </div>
      <div className="phone:col-span-2">
        <BeatLights
          beats={Math.ceil(barTicks(song.bars[order[Math.max(0, step ?? 0)]!]!) / beatTicks)}
          click={live && { beat: Math.floor(live.tick / beatTicks) }}
          accent
          silent={() => false}
        />
      </div>
    </div>
  )

  return (
    <Page
      title={`Comp: ${song.title}`}
      beside={running}
      board={
        <CaptionedNeck
          capo={neck.capo}
          tuning={neck.tuning}
          notes={rests ? [] : (shapes[at] ?? [])}
          ghosts={coming && shapes[at + 1]}
          label={
            (rests ? 'The band rests' : `${cur.symbol} · ${onNeck}`) +
            (coming ? ` · next, ${coming.symbol}, faded` : '')
          }
        />
      }
    >
      <section
        ref={top}
        tabIndex={-1}
        aria-label="Comp along"
        className="flex scroll-mt-20 flex-col gap-4 outline-none!"
      >
        {running || listening ? (
          sounding
        ) : (
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-extrabold">Comp along · {song.title}</h2>
            {!done && (
              <p className="text-lg">
                Play the chords of {where} once through, at {bpm} bpm. The band is drums and bass: you are the
                keys. Any shape and any rhythm that fits counts.
              </p>
            )}
            {!done && bpm < full && (
              <p className="text-base text-muted">The song is at {full}. Three passes in a row add 4.</p>
            )}
          </div>
        )}
        <Status className="flex flex-col gap-2">
          {done && !running && !listening && <Result done={done} />}
        </Status>
        {/* The same two buttons throughout, so the focus stays on the one just pressed. */}
        <Actions>
          {left && (
            <Button size="lg" kbd="ArrowLeft" onClick={left.go}>
              {left.label}
            </Button>
          )}
          <Button
            key="right"
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            onClick={right.go}
            className={left ? '' : 'phone:col-span-2'}
          >
            {right.label}
          </Button>
        </Actions>
        {done?.rec && !running && (
          <Button
            className="self-start"
            icon={<Icon name={listening ? 'stop' : 'play'} />}
            onClick={listening ? take.stop : take.listen}
          >
            {listening ? 'Stop playback' : 'Listen back'}
          </Button>
        )}
        {!running && (
          <Disclosure
            label="Shapes and tempo"
            summary={`${KINDS.find(([k]) => k === kind)![1].toLowerCase()}, ${bpm} bpm`}
          >
            <Segmented label="Shapes on the neck" value={kind} options={KINDS} onChange={setKind} />
            <BpmControl bpm={bpm} onChange={props.onBpm} />
          </Disclosure>
        )}
        {running || done ? (
          <CompBars
            spans={spans}
            silent={order.map((b) => !!song.bars[b]!.silent)}
            heard={running ? take.heard : done!.heard}
            step={step}
          />
        ) : (
          <SongChart song={song} spot={null} range={whole ? undefined : range} />
        )}
        <MicOff>
          With the mic on, each chord it hears is checked off and the run is recorded to listen back.
        </MicOff>
        {micOn && !running && (
          <p className="text-base text-muted">
            Wear headphones: through a speaker the mic hears the band too, and can’t pass the run.
          </p>
        )}
      </section>
    </Page>
  )
}
