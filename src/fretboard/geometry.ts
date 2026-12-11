/** Distance of fret wire n from the nut as a fraction of the scale length (12th fret = half). */
export const wire = (n: number) => 1 - 2 ** (-n / 12)

export const GAP = 34 // between strings
const TOP = 22
const BOTTOM = 40 // room for fret numbers
const PAD = 14
const OPEN = 40 // room left of the nut for open-string markers

export interface NeckLayout {
  width: number
  height: number
  /** First and last string y, for drawing across the neck. */
  top: number
  bottom: number
  wireX: (n: number) => number
  /** Marker center for a fret; fret 0 sits left of the nut (right of it when left-handed). */
  noteX: (fret: number) => number
  stringY: (string: number) => number
  cellAt: (x: number, y: number) => { string: number; fret: number }
}

/** True (logarithmic) fret spacing scaled so the last fret meets the right edge. */
export function neckLayout(frets: number, strings: number, leftHanded: boolean, width = 1400): NeckLayout {
  const nut = PAD + OPEN
  const unit = (width - nut - PAD) / wire(frets)
  const raw = (n: number) => nut + wire(n) * unit
  const flip = (x: number) => (leftHanded ? width - x : x)
  const stringY = (s: number) => TOP + (s - 1) * GAP
  return {
    width,
    height: TOP + (strings - 1) * GAP + BOTTOM,
    top: stringY(1),
    bottom: stringY(strings),
    wireX: (n) => flip(raw(n)),
    noteX: (f) => flip(f === 0 ? PAD + OPEN / 2 : (raw(f - 1) + raw(f)) / 2),
    stringY,
    cellAt: (x, y) => {
      const rx = flip(x)
      const string = Math.min(strings, Math.max(1, Math.round((y - TOP) / GAP) + 1))
      let fret = 0
      while (fret < frets && rx >= raw(fret)) fret++
      return { string, fret: rx < nut ? 0 : fret }
    },
  }
}

/**
 * Where to scroll the phone strip so the span [lo, hi] (px) is in view: centered, never before the nut. Null when
 * it is already in view, or wider than the view (a whole-neck shape: leave it where the player put it).
 */
export function scrollToShow(lo: number, hi: number, view: number, scrollLeft: number): number | null {
  if (hi - lo > view || (lo >= scrollLeft && hi <= scrollLeft + view)) return null
  return Math.max(0, (lo + hi) / 2 - view / 2)
}
