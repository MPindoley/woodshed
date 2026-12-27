import { useId } from 'react'
import type { Attempt } from '../../data/db'
import { GAP, neckLayout } from '../../fretboard/geometry'
import { NeckArt } from '../../fretboard/NeckArt'
import { useStrip } from '../../fretboard/useStrip'
import { cellOf, fretHeat, heatSummary, known } from '../../practice/progress'
import { music } from '../../ui/music'
import { useSettings } from '../../ui/settings'
import type { Behind } from './BehindSheet'
import { pressKeys, seconds } from './format'
import { HatchPattern, Reading } from './parts'

const FRETS = 11 // fretHeat places every note at its lowest fret: 0 to 11
const OPEN_HALF = 17

/**
 * Find the note on the neck: each position tried is a box over its string and fret, hatched once it is known with
 * its median time to find it, plain while still learning with its right of tried. Untried positions stay bare.
 * Each box opens the finds behind it.
 */
export function HeatMap({ attempts, open }: { attempts: Attempt[]; open: (b: Behind) => void }) {
  const { leftHanded, wood } = useSettings()
  const hatch = useId()
  const heat = fretHeat(attempts)
  const s = heatSummary(heat)
  const n = neckLayout(FRETS, 6, leftHanded, 1000)
  const strip = useStrip(leftHanded)

  if (!s.tried) return <Reading>Find a few notes with the mic on to start this map.</Reading>
  const finds = new Map<string, Attempt[]>()
  for (const a of attempts) {
    const key = cellOf(a)
    if (!key) continue
    const list = finds.get(key)
    if (list) list.push(a)
    else finds.set(key, [a])
  }
  return (
    <>
      <Reading>
        {s.medianMs !== null && <>Median {seconds(s.medianMs)} to find a note · </>}
        {s.known} of {6 * (FRETS + 1)} positions known
        {s.strings > 0 && ` · ${s.strings} ${s.strings === 1 ? 'string' : 'strings'} known end to end`}
      </Reading>
      <div ref={strip} className="phone:-mx-4 strip:overflow-x-auto strip:overscroll-x-contain">
        <svg
          viewBox={`0 0 ${n.width} ${n.height}`}
          role="group"
          aria-label="Find the note, position by position"
          className="w-full select-none strip:h-[clamp(150px,30dvh,190px)] strip:w-auto strip:max-w-none"
        >
          <defs>
            <HatchPattern id={hatch} />
          </defs>
          <NeckArt n={n} frets={FRETS} strings={6} capo={0} wood={wood} />
          {[...heat].map(([key, c]) => {
            const [string, fret] = key.split(':').map(Number) as [number, number]
            const xs = fret
              ? [n.wireX(fret - 1), n.wireX(fret)]
              : [n.noteX(0) - OPEN_HALF, n.noteX(0) + OPEN_HALF]
            const x = Math.min(...xs) + 3
            const w = Math.abs(xs[1]! - xs[0]!) - 6
            const y = n.stringY(string) - GAP / 2 + 2
            const h = GAP - 4
            const k = known(c)
            const list = finds.get(key)!
            const note = music(list[0]!.item.split(' ')[0]!)
            const median = c.medianMs === undefined ? '' : `, median ${seconds(c.medianMs)}`
            // The name holds what the box shows (its median, or found/tried first), so it can be said to click it.
            const said = k
              ? `${note} on string ${string}, fret ${fret}: ${c.right} of ${c.tries} right${median}, known`
              : `${c.right}/${c.tries} found: ${note} on string ${string}, fret ${fret}${median}`
            const go = () =>
              open({
                title: `${note} on string ${string}`,
                note: `Fret ${fret}: ${c.right} of ${c.tries} found${median}.`,
                attempts: list,
              })
            const text = k
              ? c.medianMs === undefined
                ? ''
                : (c.medianMs / 1000).toFixed(1)
              : `${c.right}/${c.tries}`
            return (
              <g
                key={key}
                role="button"
                tabIndex={0}
                aria-label={said}
                onClick={go}
                onKeyDown={pressKeys(go)}
                className="group cursor-pointer outline-none"
              >
                <title>{said}</title>
                <rect x={x} y={y} width={w} height={h} rx={2} fill="var(--color-bg)" />
                {k && <rect x={x} y={y} width={w} height={h} rx={2} fill={`url(#${hatch})`} />}
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={2}
                  fill="none"
                  stroke={k ? 'var(--color-ink)' : 'var(--color-rule)'}
                  strokeWidth={k ? 1.5 : 1}
                />
                {text && (
                  <>
                    {k && (
                      <rect
                        x={x + w / 2 - Math.min(15, w / 2 - 1.5)}
                        y={y + h / 2 - 7.5}
                        width={Math.min(30, w - 3)}
                        height={15}
                        rx={1}
                        fill="var(--color-bg)"
                      />
                    )}
                    <text
                      x={x + w / 2}
                      y={y + h / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={14}
                      fontWeight={k ? 800 : 600}
                      fill={k ? 'var(--color-ink)' : 'var(--color-muted)'}
                      className="tabular-nums"
                    >
                      {text}
                    </text>
                  </>
                )}
                <rect
                  x={x - 3}
                  y={y - 3}
                  width={w + 6}
                  height={h + 6}
                  rx={2}
                  fill="none"
                  strokeWidth={2}
                  className="stroke-transparent group-hover:stroke-rule group-focus-visible:stroke-ink"
                />
              </g>
            )
          })}
        </svg>
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden className="hatch inline-block h-4 w-6 rounded-sm border-[1.5px] border-ink" />
          Known (4 of 5 found or better), with its median seconds
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="inline-block h-4 w-6 rounded-sm border border-rule bg-bg" />
          Still learning, found of tried
        </li>
        <li>Bare: not tried yet · open strings to fret 11, no capo</li>
      </ul>
    </>
  )
}
