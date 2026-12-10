/**
 * Energy-rise onset detector, fed one 128-sample block at a time. A block is an onset when the energy of its
 * first difference (a crude high-pass that favors the pick attack) jumps `riseDb` above the average of the
 * blocks before it. The time is refined to the first sample past half the block's peak.
 * shortcut: energy onsets can miss soft legato (hammer-ons, slides); switch to spectral flux if timing drills miss them.
 */
export function onsetDetector(
  rate: number,
  { riseDb = 10, floorDb = -55, refractory = 0.05, history = 8 } = {},
) {
  const past = new Array<number>(history).fill(-120)
  let k = 0
  let prev = 0
  let last = -Infinity
  return (block: Float32Array, t0: number): number | null => {
    let sum = 0
    let peak = 0
    const diff = new Float32Array(block.length)
    for (let i = 0; i < block.length; i++) {
      const d = block[i]! - prev
      prev = block[i]!
      diff[i] = d
      sum += d * d
      peak = Math.max(peak, Math.abs(d))
    }
    const db = 10 * Math.log10(sum / block.length + 1e-12)
    const avg = 10 * Math.log10(past.reduce((s, x) => s + 10 ** (x / 10), 0) / history + 1e-12)
    past[k++ % history] = db
    if (db < floorDb || db - avg < riseDb || t0 - last < refractory) return null
    let i = 0
    while (Math.abs(diff[i]!) < peak / 2) i++
    last = t0 + i / rate
    return last
  }
}
