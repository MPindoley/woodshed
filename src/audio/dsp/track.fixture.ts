// Synthetic pitch tracks for the technique tests: one point per analysis hop, with seeded jitter.
import type { PitchPoint } from './track'

/** The analyser's hop: 512 samples at 48 kHz. */
export const HOP = 512 / 48000

/** Seeded Gaussian noise (Box–Muller on a Park–Miller generator), so the tests can't flake. */
export function gauss(seed: number) {
  let s = seed
  const u = () => (s = (s * 16807) % 2147483647) / 2147483647
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())
}

/** A point every hop from `t0` for `sec` seconds: `cents(t)` above `base` (MIDI), plus `jitter` cents of noise. */
export function synth(
  sec: number,
  base: number,
  cents: (t: number) => number,
  { jitter = 3, seed = 7, t0 = 0 } = {},
): PitchPoint[] {
  const noise = gauss(seed)
  return Array.from({ length: Math.floor(sec / HOP) }, (_, i) => {
    const t = t0 + i * HOP
    return { t, pitch: base + (cents(t - t0) + jitter * noise()) / 100 }
  })
}
