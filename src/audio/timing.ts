/** A hit within this many ms of the grid counts as on time. */
export const ON_TIME_MS = 30

/**
 * Signed ms from each hit to its nearest grid point, after subtracting the round-trip latency (seconds).
 * Hits closer to halfway between two grid points than to either one (or over `maxReach` s off) are left out.
 */
export function offsetsMs(hits: number[], grid: number[], latency: number, maxReach = 0.15): number[] {
  const out: number[] = []
  for (const hit of hits) {
    const t = hit - latency
    let i = 0
    while (i < grid.length - 1 && Math.abs(grid[i + 1]! - t) <= Math.abs(grid[i]! - t)) i++
    const g = grid[i]
    if (g === undefined) continue
    const neighbor = t >= g ? grid[i + 1] : grid[i - 1]
    const off = t - g
    const reach = Math.min(maxReach, neighbor === undefined ? maxReach : 0.4 * Math.abs(neighbor - g))
    if (Math.abs(off) <= reach) out.push(off * 1000)
  }
  return out
}

export function summarize(ms: number[]) {
  const n = ms.length
  const mean = n ? ms.reduce((s, x) => s + x, 0) / n : 0
  const spread = n ? Math.sqrt(ms.reduce((s, x) => s + (x - mean) ** 2, 0) / n) : 0
  return {
    mean,
    spread,
    onTime: ms.filter((x) => Math.abs(x) <= ON_TIME_MS).length,
    early: ms.filter((x) => x < -ON_TIME_MS).length,
    late: ms.filter((x) => x > ON_TIME_MS).length,
  }
}

/** Hits per `bin` ms from −`range` to +`range` (rushing on the left, dragging on the right); hits past the ends count in the end bins. */
export function histogram(ms: number[], bin = 10, range = 100): number[] {
  const n = Math.round((2 * range) / bin)
  const out = Array<number>(n).fill(0)
  for (const x of ms) out[Math.max(0, Math.min(n - 1, Math.floor((x + range) / bin)))]!++
  return out
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length / 2
  return s.length % 2 ? s[Math.floor(m)]! : (s[m - 1]! + s[m]!) / 2
}

/**
 * Play-along latency calibration: the median offset of the hits from the clicks is the round trip (speaker to
 * ear to hand to mic to analyser). Needs at least 8 hits whose median deviation is within 25 ms, and a median
 * no more than 15 ms early: a round trip can't be negative, so hits well ahead mean the player rushed.
 */
export function calibrate(offsets: number[]) {
  if (offsets.length < 8) return { latencyMs: 0, spreadMs: Infinity, ok: false }
  const latencyMs = median(offsets)
  const spreadMs = median(offsets.map((x) => Math.abs(x - latencyMs)))
  return { latencyMs, spreadMs, ok: spreadMs <= 25 && latencyMs >= -15 }
}
