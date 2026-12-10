/** RMS and peak of a block; `clip` when a sample reaches full scale. */
export function level(block: Float32Array) {
  let sum = 0
  let peak = 0
  for (const x of block) {
    sum += x * x
    peak = Math.max(peak, Math.abs(x))
  }
  return { rms: Math.sqrt(sum / block.length), peak, clip: peak >= 0.99 }
}
