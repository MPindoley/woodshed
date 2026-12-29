import { memo, useEffect, useMemo, useRef } from 'react'
import type { ChordNote } from '../../theory/song-analysis'
import { barTicks, QUARTER, sectionsOf, type Song, type SongBar } from '../../theory/song'
import type { Key } from '../../theory/types'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { numberedFrom, useHarmony } from '../harmony/store'
import { ChordMark } from './ChordMark'
import { useFollow } from './follow'
import { comingUp } from './loop'
import { shownChords, type ShownChord } from './sheet'
import type { SongSpot } from './useSong'

/** What a bar of the chart shows, its chords written out where the one before goes on. */
interface ChartBar {
  bar: SongBar
  chords: ShownChord[]
  notes: readonly ChordNote[]
  /** The ending it belongs to: named on its first bar, '' on the next ones. */
  ending?: string
  /** Its meter is written: the song's first if it isn't 4/4, or a new one. */
  meter: boolean
}

function chartOf(song: Song, from: Key, outside: readonly ChordNote[] = []) {
  const shown = shownChords(song, from)
  let last: ShownChord | undefined
  const bars = song.bars.map((bar, i): ChartBar => {
    const own = shown[i]!
    const on = !own.length && last && !bar.silent
    const chords = on ? [{ at: 0, number: last!.number, symbol: last!.symbol }] : own
    last = chords.at(-1) ?? last
    const before = song.bars[i - 1]
    const same = before && !before.close && String(before.endings) === String(bar.endings)
    return {
      bar,
      chords,
      notes: outside.filter((n) => n.bar === i),
      meter: String(bar.time) !== String(before?.time ?? [4, 4]),
      ...(bar.endings && { ending: same ? '' : `${bar.endings.join(', ')}.` }),
    }
  })
  return {
    sections: sectionsOf(song.bars).map((s) => {
      const mine = bars.slice(s.from, s.to)
      // Signs over the chords anywhere in the section: every bar keeps their room, so the numbers stay in line.
      const signs = mine.some((b) => b.meter || b.bar.endings || (b.bar.close ?? 0) > 2)
      return { ...s, bars: mine, signs }
    }),
    // Eight a line only where every bar's chords still read at half the width.
    wide: bars.every((b) => b.chords.length < 3 && b.chords.map((c) => c.number).join('').length < 9),
  }
}

/** "the 5 of the 2" → "5 of 2", "borrowed from G minor" → "borrowed": a screen reader gets all the words. */
const short = ({ kind, words }: ChordNote) => (kind === 'secondary' ? words.replace(/\bthe /g, '') : kind)

function Outside({ note, number }: { note: ChordNote; number?: string }) {
  return (
    <span className="block w-full text-sm leading-tight font-semibold">
      {number && <NumberLabel label={number} />} <span aria-hidden>{music(short(note))}</span>
      <span className="sr-only">{music(note.words)}, </span>
    </span>
  )
}

/** A chord's name; a slash chord too long for its bar breaks before the slash. */
function Name({ symbol }: { symbol: string }) {
  const [chord, bass] = music(symbol).split('/')
  return (
    <>
      {chord}
      {bass && (
        <>
          <wbr />/{bass}
        </>
      )}
    </>
  )
}

/** A repeat's two dots beside a thick line; how many times, when it is more than twice. */
function RepeatSign({ times }: { times?: number }) {
  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 12 40"
        className={`absolute bottom-2 h-10 w-3 ${times ? 'right-0 -scale-x-100' : 'left-0'}`}
        fill="currentColor"
      >
        <path d="M0 0h3.5v40H0ZM5 0h1.25v40H5Z" />
        <circle cx={9.75} cy={14} r={1.75} />
        <circle cx={9.75} cy={26} r={1.75} />
      </svg>
      <span className="sr-only">
        {times ? `repeat, ${times} times in all, ` : 'the repeat starts here, '}
      </span>
      {!!times && times > 2 && (
        <span aria-hidden className="absolute top-1 right-1.5 text-sm leading-none font-bold">
          ×{times}
        </span>
      )}
    </>
  )
}

/** One bar between its bar lines: its chords by number and name, its signs. `edge`: where the picked stretch ends. */
const Cell = memo(function Cell(props: {
  shows: ChartBar
  index: number
  signs: boolean
  now: boolean
  picked: boolean
  edge: string
  onBar?: (bar: number) => void
}) {
  const { shows, index, signs, now, picked, edge, onBar } = props
  const { bar, chords, notes, ending, meter } = shows
  const Tag = onBar ? 'button' : 'div'
  const many = chords.length > 1
  return (
    <li className="flex min-w-0" aria-current={now || undefined}>
      <Tag
        {...(onBar && { type: 'button', 'aria-pressed': picked, onClick: () => onBar(index) })}
        className={`relative -mr-px flex min-h-17 w-full flex-1 flex-wrap content-start gap-x-1 border-x border-ink pr-1 pb-1.5 text-left ${signs ? 'pt-6.5' : 'pt-3'} ${bar.open ? 'pl-4' : 'pl-2'} ${bar.close ? 'pr-4' : ''} ${onBar ? 'transition-colors duration-150 hover:bg-ink/[0.05]' : ''}`}
      >
        <span className="sr-only">Bar {index + 1}, </span>
        {ending !== undefined && (
          <span
            className={`absolute top-0 right-0 h-4 border-t-2 border-ink pl-1 text-sm leading-tight font-bold ${ending ? 'left-1 border-l-2' : 'left-0'}`}
          >
            {ending && <span className="sr-only">ending </span>}
            {ending}
          </span>
        )}
        {meter && (
          <span
            className={`absolute top-1 text-sm leading-none font-extrabold ${ending ? 'left-9' : 'left-2'}`}
          >
            {bar.time.join('/')}
          </span>
        )}
        {bar.open && <RepeatSign />}
        {bar.silent && (
          <span className="text-lg/6 font-extrabold">
            <span aria-hidden>N.C.</span>
            <span className="sr-only">no chord, the band rests</span>
          </span>
        )}
        {chords.map((c, i) => {
          const long = c.number.length + (c.hit ? 1 : 0)
          const size =
            long > 8 ? 'text-sm/6' : long > (many ? 3 : 5) ? 'text-base/6' : many ? 'text-xl/6' : 'text-2xl/6'
          const note = notes.find((n) => n.chord === i)
          return (
            // Half a bar each; one whose name needs more takes the next line, never a shorter name.
            <span key={i} className={many ? 'grow basis-[calc(50%-0.25rem)]' : 'w-full min-w-0'}>
              <span className={`block font-extrabold whitespace-nowrap ${size}`}>
                <ChordMark chord={c} />
              </span>{' '}
              <span className="block text-sm leading-tight font-semibold text-muted">
                <Name symbol={c.symbol} />
              </span>
              {note && !many && <Outside note={note} />}
            </span>
          )
        })}
        {many && notes.map((n) => <Outside key={n.chord} note={n} number={chords[n.chord]?.number} />)}
        {bar.close && <RepeatSign times={bar.close} />}
        {picked && (
          <span
            aria-hidden
            className={`pointer-events-none absolute -inset-x-px inset-y-0 border-y-2 border-ink ${edge}`}
          />
        )}
        {now && (
          <span
            data-here
            aria-hidden
            className="pointer-events-none absolute -inset-0.5 z-10 rounded-sm border-4 border-ink bg-ink/10"
          />
        )}
      </Tag>
    </li>
  )
})

/**
 * A song as a number chart: sections, bars in fours, repeats and endings, pushes and diamonds; the bar that sounds is
 * boxed. Tapping a bar picks it.
 */
export function SongChart({
  song,
  spot,
  order,
  again = false,
  range,
  outside,
  onBar,
}: {
  song: Song
  spot: SongSpot | null
  /** The written bars in the order they play, and whether it goes round again after the last. */
  order?: readonly number[]
  again?: boolean
  /** The bars picked to loop: from, and to (not included). */
  range?: readonly [number, number]
  /** The chords from outside the key, marked and named. */
  outside?: readonly ChordNote[]
  onBar?: (bar: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const numbering = useHarmony((h) => h.numbering)
  const { sections, wide } = useMemo(
    () => chartOf(song, numberedFrom(song.key, numbering), outside),
    [song, numbering, outside],
  )
  const here = spot && spot.bar >= 0 ? spot.bar : null
  /** In the count-in: where it begins. */
  const at = here ?? (spot && order?.[0])
  const step = spot?.step ?? -1
  const late = here !== null && spot!.tick >= barTicks(song.bars[here]!) - QUARTER
  const follow = useFollow(!!spot)
  useEffect(() => {
    const bars = box.current!.querySelectorAll('li')
    const mine = bars[at ?? -1]
    if (!mine || !order) return
    const top = mine.getBoundingClientRect().top
    const next = comingUp(order, step, again, (b) => bars[b]!.getBoundingClientRect().top === top)
    follow(mine, next ? bars[next.bar] : undefined, late && !!next?.leaves)
  }, [follow, at, step, late, order, again])
  // Everything picked is nothing picked.
  const [from, to] = range && range[1] - range[0] < song.bars.length ? range : [0, 0]
  return (
    <div ref={box} className="@container flex flex-col gap-5">
      {sections.map((s) => (
        <section key={s.from} aria-label={s.name} className="flex flex-col gap-2">
          {(sections.length > 1 || song.bars[0]?.section) && (
            <h3 className="self-start border border-ink px-1.5 text-base leading-6 font-extrabold">
              {s.name}
            </h3>
          )}
          <ol className={`grid grid-cols-4 gap-y-2 ${wide ? '@3xl:grid-cols-8' : ''}`}>
            {s.bars.map((shows, k) => {
              const i = s.from + k
              return (
                <Cell
                  key={i}
                  shows={shows}
                  index={i}
                  signs={s.signs}
                  now={i === here}
                  picked={i >= from && i < to}
                  edge={`${i === from ? 'border-l-2' : ''} ${i + 1 === to ? 'border-r-2' : ''}`}
                  onBar={onBar}
                />
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
