import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_VIEW, setView, useSongs, type SongView as View } from '../../data/songs'
import { playOrder, sectionsOf, type Song } from '../../theory/song'
import { detectKeys, outsideChords, sectionScales } from '../../theory/song-analysis'
import { Button, Chip } from '../../ui/Button'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { Sheet } from '../../ui/Sheet'
import { usePhone } from '../../ui/usePhone'
import { Status } from '../../ui/Verdict'
import { numberedFrom, useHarmony } from '../harmony/store'
import { hasChords, keyId, keyName, sureWords, tempoWords } from './chart'
import { barWords, loopOrder, pickLoop, type Loop } from './loop'
import { SongChart } from './SongChart'
import { SongFolds } from './SongFolds'
import { SongNeck } from './SongNeck'
import { SongNotation } from './SongNotation'
import { SongTab } from './SongTab'
import { Transport, TransportSettings } from './Transport'
import { useSong, type SongPlay } from './useSong'

const VIEWS = { chart: 'Chart', tab: 'Tab', notation: 'Notation' }

/** Tab first when the song has a guitar, then its chords, then the notes of whatever it has. */
function firstView(song: Song): Pick<View, 'view' | 'track'> {
  const guitar = song.tracks.findIndex((t) => t.kind === 'strings' && (t.tuning?.strings.length ?? 6) > 5)
  const track = guitar >= 0 ? guitar : song.tracks.findIndex((t) => t.kind === 'strings')
  if (track >= 0) return { view: 'tab', track }
  return { view: hasChords(song) || !song.tracks.length ? 'chart' : 'notation', track: 0 }
}

/**
 * One song: what drives it stays on top, then its sections to loop, its sheet, and what is folded away; the neck shows
 * the scale of the section he is in, and the notes as they play. How he leaves it is how he finds it.
 */
export function SongView(props: {
  song: Song
  onBack: () => void
  onPlay: () => void
  onEdit: () => void
  onComp: () => void
  onChange: (next: Song) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const { song } = props
  const { bars, tracks } = song
  const kept = useSongs((s) => s.views[song.id])
  const view: View = { ...DEFAULT_VIEW, ...firstView(song), ...kept }
  const set = (patch: Partial<View>) => setView(song.id, patch)
  // An edited chart may have lost the bars he looped.
  const loop = kept?.loop && kept.loop[1] <= bars.length ? kept.loop : null
  const [from, to] = loop ?? [0, bars.length]
  const order = useMemo(() => (loop ? loopOrder(bars, loop) : playOrder(bars)), [bars, loop])
  const sounds = tracks.flatMap((_, i) => (view.silent.includes(i) ? [] : [i]))
  const play = {
    song,
    order,
    loop: view.again,
    speed: view.speed,
    tracks: sounds,
    mute: view.mute,
    click: view.click,
    countIn: view.countIn,
  }
  const player = useSong(play)
  const { spot, playing } = player
  const here = spot && spot.bar >= 0 ? spot : null

  // The sheet: only what the song has, and tab only for strings.
  const shows = {
    chart: hasChords(song) || !tracks.length,
    tab: tracks.some((t) => t.kind === 'strings'),
    notation: tracks.length > 0,
  }
  const views = (Object.keys(VIEWS) as View['view'][]).filter((v) => shows[v])
  const sheet = shows[view.view] ? view.view : firstView(song).view
  const picks = tracks.flatMap((t, i) =>
    sheet === 'tab' && t.kind !== 'strings' ? [] : [[i, t.name || `Track ${i + 1}`] as const],
  )
  const track = picks.some(([i]) => i === view.track) ? view.track : (picks[0]?.[0] ?? 0)
  const part = sheet === 'chart' ? undefined : tracks[track]

  const sections = useMemo(() => sectionsOf(bars), [bars])
  const { frets, capo } = useNeck()
  const numbering = useHarmony((h) => h.numbering)
  const scales = useMemo(() => sectionScales(song, { frets, capo }), [song, frets, capo])
  const guess = useMemo(() => detectKeys(song)[0], [song])
  const outside = useMemo(
    () => outsideChords(song, numberedFrom(song.key, numbering).tonic),
    [song, numbering],
  )
  const inBar = here?.bar ?? from

  const beats = here && part?.bars[here.bar]?.filter((b) => b.at <= here.tick && b.at + b.dur > here.tick)
  const now = beats?.map((b) => `${b.voice}:${b.at}`).join()
  const sounding = useMemo(
    () => (beats ? beats.flatMap((b) => b.notes) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `beats` is new every 16th; the notes change with these
    [part, here?.bar, now],
  )

  /** The first bar tapped, waiting for the last. */
  const [first, setFirst] = useState<number | null>(null)
  /** `useSong`'s names for what this page keeps. */
  const onChange = ({ tracks: on, loop: again, ...rest }: Partial<SongPlay>) =>
    set({
      ...rest,
      ...(again !== undefined && { again }),
      ...(on && { silent: tracks.flatMap((_, i) => (on.includes(i) ? [] : [i])) }),
    })
  const pick = (next: Loop | null) => {
    setFirst(null)
    set({ loop: next, again: !!next })
  }
  const onBar = (bar: number) => (first === null ? setFirst(bar) : pick(pickLoop(first, bar)))
  const isLoop = (s: Loop) => !!loop && s[0] === from && s[1] === to
  const named = sections.some((s) => isLoop([s.from, s.to]))

  const title = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
  }, [])
  const { onPlay } = props
  useEffect(() => {
    if (playing) onPlay()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time it starts
  }, [playing])
  const phone = usePhone()
  const [settings, setSettings] = useState(false)
  const percent = `${Math.round(view.speed * 100)}%`
  const drive = { play, player, range: loop ?? undefined, onChange }
  const drawn = { song, track, range: [from, to] as const, spot, onBar }

  return (
    <Page
      title={song.title}
      board={
        <SongNeck
          at={scales.find((s) => inBar >= s.section.from && inBar < s.section.to)}
          track={part?.kind === 'strings' ? part : undefined}
          sounding={part?.kind === 'strings' ? sounding : null}
        />
      }
    >
      {/* On wide screens it scrolls inside the page's padding (24 px), and sticks at its edge. */}
      <div className="sticky -top-6 z-10 -mt-6 flex flex-col gap-x-6 gap-y-1 border-b border-line bg-bg pt-2 pb-2 phone:top-14 phone:-mx-4 phone:-mt-4 phone:px-4 phone:pt-1 short:flex-row short:items-center">
        <div className="flex min-w-0 items-center gap-2 short:flex-1">
          <Button
            variant="ghost"
            className="-ml-4 shrink-0"
            icon={<Icon name="arrow-left" />}
            onClick={props.onBack}
          >
            <span className="phone:sr-only">Songs</span>
          </Button>
          <p
            ref={title}
            tabIndex={-1}
            className="min-w-0 flex-1 truncate text-xl font-extrabold outline-none!"
          >
            {song.title}
          </p>
          {/* On a phone the settings would push the sheet off the screen, and scroll away with it. */}
          {phone && (
            <Button
              aria-haspopup="dialog"
              aria-expanded={settings}
              aria-label={`Speed, loop and sound: ${percent}`}
              icon={<Icon name="sliders" />}
              className="shrink-0"
              onClick={() => setSettings(true)}
            >
              {percent}
            </Button>
          )}
        </div>
        <Transport {...drive} />
      </div>
      {phone && settings && (
        <Sheet label="Speed, loop and sound" onClose={() => setSettings(false)}>
          <div className="p-4">
            <TransportSettings {...drive} />
          </div>
        </Sheet>
      )}
      <section aria-label="The song" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <p className="min-w-0 text-base text-muted">
            {keyName(song.key)}
            {guess && keyId(guess.key) === keyId(song.key) && ` (${sureWords(guess.sure)})`} ·{' '}
            {tempoWords(song)} · {bars[0]!.time.join('/')}
            {song.about && (
              <>
                {' · '}
                <ChartText text={song.about} />
              </>
            )}
          </p>
          {hasChords(song) && (
            <Button className="shrink-0 phone:whitespace-nowrap" onClick={props.onComp}>
              Comp along
            </Button>
          )}
        </div>
        <div role="group" aria-label="Loop a section" className={CHIP_ROW}>
          <Chip state={loop ? 'idle' : 'selected'} aria-pressed={!loop} onClick={() => pick(null)}>
            Whole song
          </Chip>
          {sections.length > 1 &&
            sections.map((s, i) => {
              const on = isLoop([s.from, s.to])
              return (
                <Chip
                  key={i}
                  state={on ? 'selected' : 'idle'}
                  aria-pressed={on}
                  onClick={() => pick([s.from, s.to])}
                >
                  {s.name}
                </Chip>
              )
            })}
          {loop && !named && (
            <Chip state="selected" aria-pressed onClick={() => pick(null)}>
              {barWords(loop)}
            </Chip>
          )}
        </div>
        {!phone && <TransportSettings {...drive} />}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {views.length > 1 && (
            <Segmented
              label="Sheet"
              variant="tabs"
              value={sheet}
              options={views.map((v) => [v, VIEWS[v]] as const)}
              onChange={(v) => set({ view: v })}
            />
          )}
          {part && picks.length > 1 && (
            <Select label="Track" inline value={track} options={picks} onChange={(t) => set({ track: t })} />
          )}
          {part && (
            <Toggle
              label="Mute this part"
              checked={view.silent.includes(track)}
              onChange={(off) =>
                set({ silent: off ? [...view.silent, track] : view.silent.filter((t) => t !== track) })
              }
            />
          )}
        </div>
        <Status className="flex flex-wrap items-center gap-3 text-base">
          {first !== null && (
            <>
              <span>Bar {first + 1} starts the loop. Now tap its last bar.</span>
              <Button size="sm" onClick={() => setFirst(null)}>
                Cancel
              </Button>
            </>
          )}
        </Status>
        {sheet === 'chart' ? (
          <SongChart
            song={song}
            spot={here}
            range={first === null ? (loop ?? undefined) : [first, first + 1]}
            outside={outside}
            onBar={onBar}
          />
        ) : sheet === 'tab' ? (
          <SongTab {...drawn} />
        ) : (
          <SongNotation {...drawn} />
        )}
      </section>
      <SongFolds
        song={song}
        guess={guess}
        outside={outside}
        onEdit={props.onEdit}
        onChange={props.onChange}
        onDelete={props.onDelete}
      />
    </Page>
  )
}

// On a phone the row scrolls sideways to the screen's edge instead of wrapping into a wall (padded for the focus ring).
const CHIP_ROW =
  'flex flex-wrap gap-1.5 phone:-mx-4 phone:-my-1.5 phone:flex-nowrap phone:scroll-px-4 phone:overflow-x-auto phone:px-4 phone:py-1.5 phone:[&>*]:shrink-0'
