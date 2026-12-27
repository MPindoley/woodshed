/** Distance of fret wire n from the nut as a fraction of the scale length (12th fret = half). */
export const wire = (n: number) => 1 - 2 ** (-n / 12)

// Sized so the phone strip draws about 1:1: 26 px markers on strings 24 px apart (they may touch; halos part them).
export const GAP = 24 // between strings
export const EDGE = 18 // board beyond the outer strings
const TOP = EDGE + 2
const BOTTOM = EDGE + 24 // room for fret numbers
const PAD = 14
const OPEN = 40 // room left of the nut for open-string markers

export interface NeckLayout {
  width: number
  height: number
  /** First and last string y, for drawing across the neck. */
  top: number
  bottom: number
  /** The board's top and bottom edges. */
  boardTop: number
  boardBottom: number
  wireX: (n: number) => number
  /** Marker center for a fret; fret 0 sits left of the nut (right of it when left-handed). */
  noteX: (fret: number) => number
  stringY: (string: number) => number
  cellAt: (x: number, y: number) => { string: number; fret: number }
}

/**
 * True (logarithmic) fret spacing scaled so the last fret meets the right edge. The default width keeps the 22nd fret
 * as wide as a marker and fits frets 0 to 4 on a phone held upright.
 */
export function neckLayout(frets: number, strings: number, leftHanded: boolean, width = 1200): NeckLayout {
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
    boardTop: stringY(1) - EDGE,
    boardBottom: stringY(strings) + EDGE,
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

const SLOP = 10 // how far (screen px) a finger may wobble in a tap

/**
 * What a touch is, from how far it has moved on screen: a tap, a sideways swipe (it scrolls and plays nothing) or a
 * drag across the strings (it plays its path).
 */
export function gesture(dx: number, dy: number): 'tap' | 'swipe' | 'drag' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= SLOP) return 'tap'
  return Math.abs(dx) >= Math.abs(dy) ? 'swipe' : 'drag'
}

export interface Point {
  x: number
  y: number
}

/**
 * Where a move label (+3, −2) goes: at the middle of the move, in the gap between strings above the string it lands
 * on, or below it when fewer markers (radius r) touch the label's box there (half sizes w and h).
 */
export function labelSpot(
  from: Point,
  to: Point,
  box: { w: number; h: number },
  markers: Point[],
  r: number,
) {
  const x = (from.x + to.x) / 2
  const hits = (y: number) =>
    markers.filter((m) => Math.abs(m.x - x) < box.w + r && Math.abs(m.y - y) < box.h + r).length
  const [above, below] = [to.y - GAP / 2, to.y + GAP / 2]
  return { x, y: hits(below) < hits(above) ? below : above }
}
