import { earPool, earProgression, sameChord } from '../theory/ear-progressions'
import type { QualityId } from '../theory/chords'
import { KEY_SIGNATURES } from '../theory/keys'
import { formatBars } from '../theory/numbers'
import { seeded } from '../theory/phrases'
import type { Degree } from '../theory/types'

/**
 * `triad` and `seventh` (7ths, then extensions) split the chord formulas; both keep `formula:<quality>` ids. `lick`
 * cards (`lick:<id>`) are made as licks are learned, due the day they are.
 */
export type Deck = 'fret' | 'triad' | 'signature' | 'seventh' | 'degree' | 'progression' | 'lick'

const NATURALS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const SHARPS = ['C#', 'D#', 'F#', 'G#', 'A#']
const frets = (notes: string[], strings: number[]) =>
  strings.flatMap((s) => notes.map((n) => `fret:${s}:${n}`))
const FIRST_DEGREES: Degree[] = ['1', '5', '3', '4', '6', '2', '7']
const LATER_DEGREES: Degree[] = ['b3', 'b7', 'b6', 'b2', '#4']

// Spelled out: Object.keys puts number-like keys ('6', '7', '9') first.
const TRIADS = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4'] as QualityId[]
const SEVENTHS = [
  ...['7', 'maj7', 'm7', 'm7b5', 'dim7', '6'],
  ...['add9', '9', 'maj9', 'm9', '11', '13', '7#9', '7b9'],
] as QualityId[]
const formulas = (qs: QualityId[]) => qs.map((q) => `formula:${q}`)

/** Four fixed progressions per ear level, each (after level 1) using a chord the level adds. */
function progressions() {
  const random = seeded(7)
  return [1, 2, 3, 4].flatMap((level) => {
    const added = earPool(level).filter((c) => !earPool(level - 1).some((x) => sameChord(x, c)))
    const out = new Set<string>()
    while (out.size < 4) {
      const p = earProgression(level, random)
      if (level === 1 || p.some((c) => added.some((x) => sameChord(x, c))))
        out.add(`prog:${level}:${formatBars(p.map((c) => [c]))}`)
    }
    return [...out]
  })
}

/** Every review card, by deck, in the order new ones are introduced. */
export const DECKS: Record<Deck, string[]> = {
  fret: [
    ...frets(NATURALS, [6, 5]),
    ...frets(NATURALS, [4, 3, 2, 1]),
    ...frets(SHARPS, [6, 5]),
    ...frets(SHARPS, [4, 3, 2, 1]),
  ],
  triad: formulas(TRIADS),
  // From no accidentals to seven, each sharp key before the flat one of its size.
  signature: KEY_SIGNATURES.toReversed()
    .sort((a, b) => a.accidentals.length - b.accidentals.length)
    .map((k) => `signature:${k.tonic}`),
  seventh: formulas(SEVENTHS),
  degree: [...FIRST_DEGREES, ...LATER_DEGREES].map((d) => `degree:${d}`),
  progression: progressions(),
  lick: [],
}

export type CardPrompt =
  | { deck: 'fret'; string: number; note: string }
  | { deck: 'formula'; quality: QualityId }
  | { deck: 'signature'; tonic: string }
  | { deck: 'degree'; degree: Degree }
  | { deck: 'progression'; level: number; text: string }
  | { deck: 'lick'; id: string }

/** A card id back into what to ask. */
export function cardPrompt(id: string): CardPrompt {
  const [deck, a, b] = id.split(':') as [string, string, string]
  if (deck === 'fret') return { deck, string: Number(a), note: b }
  if (deck === 'formula') return { deck, quality: a as QualityId }
  if (deck === 'signature') return { deck, tonic: a }
  if (deck === 'degree') return { deck, degree: a }
  if (deck === 'lick') return { deck, id: a }
  return { deck: 'progression', level: Number(a), text: b }
}

/**
 * Today's review: due cards, earliest first, then up to `newLeft` new cards taken in turn from each deck, in
 * each deck's introduction order.
 */
export function reviewQueue(stored: { id: string; due: number }[], now: number, newLeft: number) {
  const seen = new Set(stored.map((c) => c.id))
  const due = stored
    .filter((c) => c.due <= now)
    .sort((a, b) => a.due - b.due)
    .map((c) => c.id)
  const fresh = Object.values(DECKS).map((ids) => ids.filter((id) => !seen.has(id)))
  const out: string[] = []
  for (let i = 0; out.length < newLeft && fresh.some((ids) => i < ids.length); i++)
    for (const ids of fresh) if (i < ids.length && out.length < newLeft) out.push(ids[i]!)
  return [...due, ...out]
}
