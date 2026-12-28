import workletUrl from './analyser.worklet.ts?worker&url'
import type { Pitch } from './dsp/pitch'
import { audio } from './pluck'

export interface Frame {
  type: 'frame'
  /** Audio-clock time at the end of the hop. */
  t: number
  pitch: Pitch | null
  rms: number
  peak: number
  clip: boolean
  /** Audio-clock time of an onset in this hop. */
  onset: number | null
}

export interface StrumSpectrum {
  type: 'spectrum'
  /** The strum's onset time. */
  t: number
  semis: number[]
}

/** A chunk of the summed input, recorded on the audio thread. */
export interface Pcm {
  type: 'pcm'
  /** Audio-clock time of the first sample. */
  t: number
  samples: Float32Array
}

export interface OpenInput {
  label: string
  /**
   * Ask for a semitone spectrum after each onset (strum checks). A new strum calls off the last one's; with `every` it
   * doesn't, and a chord that rings on is analysed again.
   */
  spectrum: (on: boolean, every: boolean) => void
  /** Post the input itself while on (takes). */
  record: (on: boolean) => void
  stop: () => void
}

let loaded: Promise<void> | undefined

export async function audioInputs(): Promise<{ id: string; label: string }[]> {
  const all = await navigator.mediaDevices.enumerateDevices()
  return all
    .filter((d) => d.kind === 'audioinput')
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Input ${i + 1}` }))
}

/**
 * Open the mic or interface with every voice-call filter off, and analyse it on the audio thread. `onEnded` runs when
 * the input goes away by itself (unplugged, or taken by a phone call), never after `stop`.
 */
export async function openInput(
  deviceId: string | undefined,
  onMessage: (m: Frame | StrumSpectrum | Pcm) => void,
  onEnded: () => void,
): Promise<OpenInput> {
  const { ctx } = audio()
  loaded ??= ctx.audioWorklet.addModule(workletUrl)
  await loaded
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  })
  stream.getAudioTracks()[0]?.addEventListener('ended', onEnded)
  const source = ctx.createMediaStreamSource(stream)
  const node = new AudioWorkletNode(ctx, 'woodshed-analyser')
  node.port.onmessage = (e: MessageEvent<Frame | StrumSpectrum | Pcm>) => onMessage(e.data)
  // The analyser outputs silence; connecting it keeps the browser pulling audio through it.
  source.connect(node).connect(ctx.destination)
  return {
    label: stream.getAudioTracks()[0]?.label ?? 'Input',
    spectrum: (on, every) => node.port.postMessage({ spectrum: on, every }),
    record: (on) => node.port.postMessage({ record: on }),
    stop: () => {
      source.disconnect()
      node.disconnect()
      stream.getTracks().forEach((t) => t.stop())
    },
  }
}
