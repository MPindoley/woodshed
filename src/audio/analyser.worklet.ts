// Runs on the audio thread. Every hop it posts the pitch, level and any onset, timed on the audio clock; after
// an onset, when asked, it also posts the strum's semitone spectrum (of a quick run the last strum's, or every one's).
// While recording it posts the summed input in chunks, each with the audio-clock time of its first sample.
import { level } from './dsp/level'
import { onsetDetector } from './dsp/onset'
import { pitchDetector, windowSize } from './dsp/pitch'
import { semitoneSpectrum, SPECTRUM_SIZE } from './dsp/voicing'

declare const sampleRate: number
declare const currentTime: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void

const HOP = 512
/** The strum window starts this long after the onset, past the pick noise. */
const STRUM_DELAY = 0.12
/** With every strum wanted, what rings this long without an attack is analysed again: a soft strum sets off none. */
const RINGING = 0.5
/** Samples per recorded chunk (a multiple of the 128-sample render quantum). */
const CHUNK = 4096

class Analyser extends AudioWorkletProcessor {
  private ring = new Float32Array(2 ** Math.ceil(Math.log2(SPECTRUM_SIZE + sampleRate)))
  private written = 0
  private size = windowSize(sampleRate)
  private detect = pitchDetector(this.size)
  private onset = onsetDetector(sampleRate)
  private frame = new Float32Array(this.size)
  private block = new Float32Array(128)
  private sinceHop = 0
  private rawPeak = 0
  private lastOnset: number | null = null
  private wantSpectrum = false
  private everyStrum = false
  /** Where the strums still to analyse have their windows start. */
  private strums: number[] = []
  private lastStrum = 0
  private spectrum: ((f: Float32Array) => number[]) | null = null
  private rec: Float32Array | null = null
  private recAt = 0
  private recPos = 0

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<{ spectrum?: boolean; every?: boolean; record?: boolean }>) => {
      if (e.data.spectrum !== undefined) {
        this.wantSpectrum = e.data.spectrum
        this.everyStrum = !!e.data.every
        if (this.wantSpectrum) this.spectrum ??= semitoneSpectrum(SPECTRUM_SIZE, sampleRate)
      }
      if (e.data.record !== undefined) {
        this.flush()
        this.rec = e.data.record ? new Float32Array(CHUNK) : null
      }
    }
  }

  /** Post the recorded chunk so far. */
  private flush() {
    if (!this.rec || this.recPos === 0) return
    const samples = this.rec.slice(0, this.recPos)
    this.port.postMessage({ type: 'pcm', t: this.recAt, samples }, [samples.buffer])
    this.recPos = 0
  }

  /** The `n` samples ending `ago` samples back from the newest, oldest first. */
  private recent(out: Float32Array, ago = 0) {
    const mask = this.ring.length - 1
    const end = this.written - ago
    for (let i = 0; i < out.length; i++) out[i] = this.ring[(end - out.length + i) & mask]!
    return out
  }

  process(inputs: Float32Array[][]) {
    const channels = inputs[0]
    const n = channels?.[0]?.length ?? 0
    if (!channels || n === 0) return true
    if (this.block.length !== n) this.block = new Float32Array(n)
    // Sum the channels: an interface may put the guitar on either input. Clipping is judged per channel, before
    // the sum, so a mono mic copied to both channels doesn't read as clipped.
    this.block.fill(0)
    for (const ch of channels)
      for (let i = 0; i < n; i++) {
        this.block[i]! += ch[i]!
        this.rawPeak = Math.max(this.rawPeak, Math.abs(ch[i]!))
      }
    const mask = this.ring.length - 1
    for (let i = 0; i < n; i++) this.ring[(this.written + i) & mask] = this.block[i]!
    this.written += n
    if (this.rec) {
      if (this.recPos === 0) this.recAt = currentTime
      this.rec.set(this.block.subarray(0, Math.min(n, CHUNK - this.recPos)), this.recPos)
      this.recPos += n
      if (this.recPos >= CHUNK) this.flush()
    }

    const hit = this.onset(this.block, currentTime)
    if (hit !== null) {
      this.lastOnset = hit
      if (this.wantSpectrum) this.strums = [...(this.everyStrum ? this.strums : []), hit + STRUM_DELAY]
    }

    const end = currentTime + n / sampleRate
    if (this.everyStrum && !this.strums.length && end - this.lastStrum > RINGING) this.strums = [end]
    const [strumAt] = this.strums
    if (this.spectrum && strumAt !== undefined && end >= strumAt + SPECTRUM_SIZE / sampleRate) {
      const ago = Math.round((end - strumAt - SPECTRUM_SIZE / sampleRate) * sampleRate)
      const semis = this.spectrum(this.recent(new Float32Array(SPECTRUM_SIZE), ago))
      this.port.postMessage({ type: 'spectrum', t: strumAt - STRUM_DELAY, semis })
      this.strums = this.strums.slice(1)
      this.lastStrum = strumAt
    }

    this.sinceHop += n
    if (this.sinceHop >= HOP) {
      this.sinceHop = 0
      this.recent(this.frame)
      const { rms, peak } = level(this.frame.subarray(this.size - HOP))
      const clip = this.rawPeak >= 0.99
      this.rawPeak = 0
      this.port.postMessage({
        type: 'frame',
        t: end,
        pitch: this.detect(this.frame, sampleRate),
        rms,
        peak,
        clip,
        onset: this.lastOnset,
      })
      this.lastOnset = null
    }
    return true
  }
}

registerProcessor('woodshed-analyser', Analyser)
