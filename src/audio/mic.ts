import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { noteTracker } from './dsp/notes'
import type { Pitch } from './dsp/pitch'
import { audioInputs, openInput, type Frame, type OpenInput, type Pcm, type StrumSpectrum } from './input'

export interface HeardNote extends Pitch {
  /** Audio-clock time the note was confirmed. */
  t: number
}

interface MicState {
  status: 'off' | 'starting' | 'on' | 'blocked'
  message: string
  label: string
  devices: { id: string; label: string }[]
  /** Input level, 0 to 1, updated about 20 times a second. */
  rms: number
  peak: number
  /** True for 2 s after a clipped sample. */
  clipping: boolean
}

export const useMic = create<MicState>(() => ({
  status: 'off',
  message: '',
  label: '',
  devices: [],
  rms: 0,
  peak: 0,
  clipping: false,
}))

const frames = new Set<(f: Frame) => void>()
const notes = new Set<(n: HeardNote) => void>()
const onsets = new Set<(t: number) => void>()
const strums = new Set<(s: StrumSpectrum) => void>()
const pcms = new Set<(p: Pcm) => void>()
let input: OpenInput | undefined
let spectrumWanted = 0
let everyWanted = 0
let recordWanted = 0

const listen =
  <T>(set: Set<(x: T) => void>) =>
  (cb: (x: T) => void) => {
    set.add(cb)
    return () => void set.delete(cb)
  }
/** Every analysis hop (about 94 a second). Keep handlers cheap; never set React state per frame. */
export const onFrame = listen(frames)
/** A steady new note (two matching hops). */
export const onNote = listen(notes)
/** A pick attack, on the audio clock. */
export const onOnset = listen(onsets)
const askSpectrum = () => input?.spectrum(spectrumWanted > 0, everyWanted > 0)
/**
 * The spectrum of each strum, while some component wants strum checks. A strum within half a second of the last one calls
 * that one's off, unless `every` strum is wanted (comping in 8ths); then a chord that rings on is heard again too.
 */
export function onStrum(cb: (s: StrumSpectrum) => void, every = false) {
  strums.add(cb)
  spectrumWanted++
  everyWanted += Number(every)
  askSpectrum()
  return () => {
    strums.delete(cb)
    spectrumWanted--
    everyWanted -= Number(every)
    askSpectrum()
  }
}

/** The input itself, in chunks on the audio clock, while some component records. */
export function onPcm(cb: (p: Pcm) => void) {
  pcms.add(cb)
  if (recordWanted++ === 0) input?.record(true)
  return () => {
    pcms.delete(cb)
    if (--recordWanted === 0) input?.record(false)
  }
}

export async function startMic(deviceId?: string) {
  if (input) return
  useMic.setState({ status: 'starting', message: '' })
  try {
    const track = noteTracker()
    let lastLevel = 0
    let clipUntil = 0
    const onMessage = (m: Frame | StrumSpectrum | Pcm) => {
      if (m.type === 'spectrum') return strums.forEach((cb) => cb(m))
      if (m.type === 'pcm') return pcms.forEach((cb) => cb(m))
      frames.forEach((cb) => cb(m))
      if (m.onset !== null) onsets.forEach((cb) => cb(m.onset!))
      const note = track(m.pitch, m.onset !== null)
      if (note) notes.forEach((cb) => cb({ ...note, t: m.t }))
      if (m.clip) clipUntil = m.t + 2
      if (m.t - lastLevel > 0.05) {
        lastLevel = m.t
        useMic.setState({ rms: m.rms, peak: m.peak, clipping: m.t < clipUntil })
      }
    }
    input = await openInput(deviceId, onMessage, () =>
      stopMic('The mic stopped, maybe for a phone call or a loose cable. Turn it on again to go on.'),
    )
    askSpectrum()
    if (recordWanted > 0) input.record(true)
    useMic.setState({ status: 'on', label: input.label, devices: await audioInputs() })
  } catch (e) {
    input = undefined
    const { name, message } = e as DOMException
    const blocked = name === 'NotAllowedError' || name === 'SecurityError'
    useMic.setState({
      status: blocked ? 'blocked' : 'off',
      message: blocked
        ? 'The mic is blocked. In the browser, allow it from the address bar. In the installed app, hold the app icon, then App info, Permissions, Microphone.'
        : name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'No mic found. Check that it is connected, then try again.'
          : `The mic did not open: ${message}`,
    })
  }
}

/** `message`: why, when the mic stopped by itself. */
export function stopMic(message = '') {
  input?.stop()
  input = undefined
  useMic.setState({ status: 'off', message, rms: 0, peak: 0, clipping: false })
}

/**
 * The heard note and its cents, averaged while the same note holds and kept for 300 ms through a dropout,
 * re-rendering at most once per animation frame. Null while the mic is off.
 */
export function useHeldPitch() {
  const mic = useMic((m) => m.status === 'on')
  const [shown, setShown] = useState<{ midi: number; cents: number } | null>(null)
  useEffect(() => {
    let s: { midi: number; cents: number } | null = null
    let heard = -Infinity
    let raf = 0
    const off = onFrame((f) => {
      const p = f.pitch && f.pitch.clarity >= 0.9 ? f.pitch : null
      if (p) {
        heard = f.t
        s = s && s.midi === p.midi ? { midi: p.midi, cents: s.cents + 0.3 * (p.cents - s.cents) } : p
      } else if (f.t - heard > 0.3) s = null
      raf ||= requestAnimationFrame(() => {
        raf = 0
        setShown(s && { midi: s.midi, cents: s.cents })
      })
    })
    return () => {
      off()
      cancelAnimationFrame(raf)
    }
  }, [])
  return mic ? shown : null
}
