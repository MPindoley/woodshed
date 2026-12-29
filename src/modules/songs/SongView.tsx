import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_VIEW, setView, useSongs, type SongView as View } from '../../data/songs'
import { playOrder, type Song } from '../../theory/song'
import { detectKeys, outsideChords, sectionScales } from '../../theory/song-analysis'
import { Button } from '../../ui/Button'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { Sheet } from '../../ui/Sheet'
import { usePhone } from '../../ui/usePhone'
import { StandardTuning } from '../../ui/StandardTuning'
import { Status } from '../../ui/Verdict'
import { numberedFrom, useHarmony } from '../harmony/store'
import { hasChords, keyWords, tempoWords } from './chart'
import { loopOrder, pickLoop, type Loop } from './loop'
import { LoopChips } from './LoopChips'
import { SongChart } from './SongChart'
import { SongFolds } from './SongFolds'
import { SongNeck } from './SongNeck'
import { SongNotation } from './SongNotation'
import { SongTab } from './SongTab'
import { Transport, TransportFold, TransportSettings } from './Transport'
import { useArrival } from './useArrival'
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

  /** The shown part is played on strings: the neck follows it. */
  const onNeck = part?.kind === 'strings'
  /** The part the neck is tuned and capoed as: the shown one, or the song's guitar. His own setting waits. */
  const strung = onNeck ? part : tracks[firstView(song).track]
  const { frets, capo: own } = useNeck()
  const capo = strung?.capo ?? own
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
  // Both keep their identity while it plays: the chips and the still part of the sheet aren't drawn again.
  const pick = useCallback(
    (next: Loop | null) => {
      setFirst(null)
      setView(song.id, { loop: next, again: !!next })
    },
    [song.id],
  )
  const onBar = useCallback(
    (bar: number) => (first === null ? setFirst(bar) : pick(pickLoop(first, bar))),
    [first, pick],
  )

  const title = useArrival<HTMLParagraphElement>()
  const { onPlay } = props
  useEffect(() => {
    if (playing) onPlay()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time it starts
  }, [playing])
  const phone = usePhone()
  const [settings, setSettings] = useState(false)
  const percent = `${Math.round(view.speed * 100)}%`
  const drive = { play, player, range: loop ?? undefined, onChange }
  const drawn = {
    song,
    track,
    range: [from, to] as const,
    spot,
    order,
    again: view.again,
    picked: first ?? undefined,
    onBar,
  }

  return (
    <Page
      title={song.title}
      board={
        <SongNeck
          at={scales.find((s) => inBar >= s.section.from && inBar < s.section.to)}
          track={strung}
          sounding={onNeck ? sounding : null}
          named={scales.length > 1}
        />
      }
    >
      {/* On wide screens it scrolls inside the page's padding (24 px), and sticks at its edge. */}
      <div className="sticky -top-6 z-10 -mx-0.5 -mt-6 flex flex-col gap-x-6 gap-y-1 border-b border-line bg-bg px-0.5 pt-2 pb-2 phone:top-14 phone:-mx-4 phone:-mt-4 phone:px-4 phone:pt-1 short:flex-row short:items-center">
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
        {/* Over the sheet, wherever he has scrolled it to, and without moving it. */}
        <Status className="absolute inset-x-0 top-full bg-bg">
          {first !== null && (
            <div className="flex items-center justify-between gap-3 border-b border-ink py-1 text-base phone:px-4">
              <span>Bar {first + 1} starts the loop. Now tap its last bar.</span>
              <Button size="sm" onClick={() => setFirst(null)}>
                Cancel
              </Button>
            </div>
          )}
        </Status>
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
            {keyWords(song, guess)} · {tempoWords(song)} · {bars[0]!.time.join('/')}
          </p>
          {hasChords(song) && (
            <Button className="shrink-0 phone:whitespace-nowrap" onClick={props.onComp}>
              Comp along
            </Button>
          )}
        </div>
        {song.about && (
          <p className="max-w-2xl text-base">
            <ChartText text={song.about} />
          </p>
        )}
        <LoopChips bars={bars} loop={loop} onPick={pick} />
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
          {strung?.tuning && (strung.tuning.id !== 'standard' || !!capo || !!own) && (
            <p className="text-base text-muted">
              {music(strung.tuning.name)}
              {capo ? ` · capo ${capo}` : own ? ' · no capo' : ''}
              {capo !== own && ', for this song only'}
            </p>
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
        {sheet === 'chart' ? (
          <SongChart
            song={song}
            spot={spot}
            order={order}
            again={view.again}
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
      {!tracks.length && <StandardTuning />}
      <div className="flex flex-col">
        {!phone && <TransportFold {...drive} />}
        <SongFolds
          song={song}
          guess={guess}
          outside={outside}
          onEdit={props.onEdit}
          onChange={props.onChange}
          onDelete={props.onDelete}
        />
      </div>
    </Page>
  )
}
