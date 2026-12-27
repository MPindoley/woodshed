// Rhythm reading (unit 1.4): forty one-bar rhythms in four grades, and lines made of them. A bar is written one
// character a step (16ths; 12 triplet steps in a shuffle bar): `x` a hit, `-` it goes on, `.` a rest.
import type { LickNote } from './licks'

/** The rhythms by grade: quarters and halves, 8ths, 16ths, hits behind a rest. */
export const RHYTHMS: readonly (readonly string[])[] = [
  [
    'x---x---x---x---',
    'x-------x---x---',
    'x---x---x-------',
    'x---x---....x---',
    'x---....x---....',
    'x-------x-------',
    'x---x---x---....',
    '....x---x---x---',
    'x---....x---x---',
    '....x---....x---',
  ],
  [
    'x-x-x-x-x-x-x-x-',
    'x---x-x-x---x-x-',
    'x-x-x---x-x-x---',
    'x---x---x-x-x---',
    'x-x-x---x-------',
    'x---x-x-x-x-x---',
    'x---x---x---x-x-',
    'x-x-x-x-x---x---',
    'x-------x-x-x-x-',
    'x-x-x---x---....',
  ],
  [
    'xxxxx---xxxxx---',
    'x---xxxxx---xxxx',
    'x-xxx---x-xxx---',
    'xxx-x---xxx-x---',
    'x-xxx-xxx-xxx---',
    'xxx-xxx-x---x---',
    'x-x-xxxxx-x-x---',
    'x--xx---x--xx---',
    'x-x-x-xxx-x-x---',
    'x---x--xx---x--x',
  ],
  [
    '..x-..x-..x-..x-',
    'x---..x-x---..x-',
    '..x-x---..x-x---',
    'x-..x-..x-..x-..',
    'x---x---..x-x---',
    '..x-..x-x---x---',
    'x-x-..x-x-x-..x-',
    'x---..x-..x-x---',
    '..xxx---..xxx---',
    'x-x-x---..x-x-x-',
  ],
]

/** Shuffle bars for reading (unit 2.7): long and short 8ths on a triplet grid. */
export const SHUFFLES: readonly string[] = [
  'x--x--x--x--',
  'x-xx-xx-xx-x',
  'x--x-xx--x-x',
  'x-xx--x-xx--',
  'x-xx-xx--x--',
  'x--x--x-xx--',
  'x-----x-xx--',
  'x-xx-xx-----',
]

export interface Hit {
  at: number
  dur: number
}

/** A written bar's hits, in steps from its start. */
export const barHits = (bar: string): Hit[] =>
  [...bar.matchAll(/x-*/g)].map((m) => ({ at: m.index, dur: m[0].length }))

const pick = <T>(xs: readonly T[], random: () => number) => xs[Math.floor(random() * xs.length)]!

/** `bars` bars from these lists: at least every other one from the last (the new grade), none twice in a row. */
export function drawBars(
  lists: readonly (readonly string[])[],
  bars: number,
  random: () => number,
): string[] {
  const out: string[] = []
  for (let b = 0; b < bars; b++) {
    const list = b % 2 === 0 ? lists.at(-1)! : lists.flat()
    out.push(
      pick(
        list.filter((r) => r !== out.at(-1)),
        random,
      ),
    )
  }
  return out
}

/** A line to strum on muted strings: `bars` bars of the grade (1–4) and the ones before it. */
export function rhythmLine(grade: number, bars: number, random: () => number = Math.random): LickNote[] {
  return drawBars(RHYTHMS.slice(0, grade), bars, random).flatMap((bar, b) =>
    barHits(bar).map(({ at, dur }) => ({
      // One place for every hit: the staff's middle line, written as an x.
      string: 3,
      fret: 4,
      midi: 59,
      note: 'B',
      degree: '1',
      at: 16 * b + at,
      dur,
      tech: ['mute' as const],
    })),
  )
}
