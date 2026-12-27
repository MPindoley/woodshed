import { useEffect, useRef, useState } from 'react'
import { useMic } from '../../audio/mic'
import { startBacking, type BackingConfig, type ScheduledBar } from '../../audio/player'
import { audio, pluck } from '../../audio/pluck'
import { scoreAnswer, type ExpectedNote, type Score } from '../../audio/score'
import { STYLES } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { homeMidi } from '../../theory/ear'
import { parseNashville, realize } from '../../theory/numbers'
import { CALL_LEVELS, callPhrase, type PhraseNote, type PhraseScale } from '../../theory/phrases'
import { useSettings } from '../../ui/settings'
import { listenEar } from './listen'
import type { CallStyle } from './store'

export interface CallOptions {
  tonic: string
  level: number
  scale: PhraseScale
  style: CallStyle
  bpm: number
  repeat: boolean
  /** Call and sing back only (the re-entry check's Sing-match): a 2-section cycle, no played answer. */
  sungOnly?: boolean
}

/** -1 count-in, then 0 call, 1 sing it back, 2 call again, 3 play it back. */
export type Section = -1 | 0 | 1 | 2 | 3

export interface Answer {
  kind: 'sing' | 'play'
  phrase: PhraseNote[]
  score: Score
}

interface Window {
  kind: Answer['kind']
  start: number
  end: number
  expected: ExpectedNote[]
  heard: { midi: number; t: number }[]
  phrase: PhraseNote[]
  level: number
  reach: number
}

/**
 * Call and response on the backing clock: drums only, the tonic on the count-in, then a 4-section cycle (call, sing,
 * call, play; or call, sing when `sungOnly`), each section 1 or 2 bars. A new phrase each cycle unless `repeat`.
 * Answers are scored as each window closes. Re-renders on each section and each score.
 */
export function useCall(playing: boolean, opts: CallOptions) {
  const ref = useRef(opts)
  useEffect(() => {
    ref.current = opts
  })
  const mic = useMic((m) => m.status === 'on')
  const [section, setSection] = useState<Section | null>(null)
  const [answers, setAnswers] = useState<{ sing?: Answer; play?: Answer }>({})

  useEffect(() => {
    if (!playing) return
    const { ctx } = audio()
    const marks: { time: number; section: Section }[] = []
    const windows: Window[] = []
    let cycle: { start: number; bars: number; phrase: PhraseNote[]; level: number } | null = null

    const onBar = (bar: ScheduledBar, beat: number, bus: AudioNode) => {
      const o = ref.current
      if (bar.index < 0) {
        marks.push({ time: bar.time, section: -1 })
        return pluck(homeMidi(o.tonic), bar.time, beat, undefined, bus)
      }
      if (!cycle || bar.index >= cycle.start + (o.sungOnly ? 2 : 4) * cycle.bars) {
        const bars = CALL_LEVELS[o.level - 1]!.bars
        const phrase =
          cycle && o.repeat && cycle.level === o.level ? cycle.phrase : callPhrase(o.level, o.tonic, o.scale)
        cycle = { start: bar.index, bars, phrase, level: o.level }
      }
      const pos = bar.index - cycle.start
      const section = Math.floor(pos / cycle.bars) as Section
      const inSection = pos % cycle.bars
      if (inSection === 0) marks.push({ time: bar.time, section })
      if (section === 0 || section === 2) {
        for (const n of cycle.phrase)
          if (Math.floor(n.at / 4) === inSection)
            pluck(n.midi, bar.time + (n.at - inSection * 4) * beat, n.dur * beat * 0.9, undefined, bus)
      } else if (inSection === 0) {
        const grid = CALL_LEVELS[cycle.level - 1]!.grid
        windows.push({
          kind: section === 1 ? 'sing' : 'play',
          start: bar.time,
          end: bar.time + cycle.bars * bar.length,
          expected: cycle.phrase.map((n) => ({ midi: n.midi, at: bar.time + n.at * beat })),
          heard: [],
          phrase: cycle.phrase,
          level: cycle.level,
          reach: Math.min(0.25, (0.45 * beat) / grid),
        })
      }
    }
    const one = realize(parseNashville('1'), ref.current.tonic)[0]!
    const cfg = (): BackingConfig => ({
      bars: [[one]],
      style: STYLES[ref.current.style],
      bpm: ref.current.bpm,
      mute: { drums: false, bass: true, keys: true },
      onBar,
    })
    const run = startBacking(cfg)

    const into = (kind: Window['kind'], n: { midi: number; t: number }) =>
      windows.find((w) => w.kind === kind && n.t >= w.start - w.reach && n.t < w.end)?.heard.push(n)
    const offMic = listenEar(
      () => ({ level: 0, quiet: 0 }),
      () => ({
        onSung: (s) => s.new && into('sing', { midi: s.midi, t: s.t }),
        onPlayed: (n) => into('play', n),
      }),
    )

    let shown: Section | null = null
    let raf = 0
    const tick = () => {
      const now = ctx.currentTime - (ctx.outputLatency || 0)
      const m = marks.findLast((x) => x.time <= now)
      if (m && m.section !== shown) setSection((shown = m.section))
      while (windows.length && windows[0]!.end + windows[0]!.reach < ctx.currentTime) {
        const w = windows.shift()!
        const latency = (useSettings.getState().latencyMs ?? 0) / 1000
        const score = scoreAnswer(w.expected, w.heard, {
          latency,
          reach: w.reach,
          band: w.kind === 'sing' ? 0.08 : 0.03,
        })
        setAnswers((a) => ({ ...a, [w.kind]: { kind: w.kind, phrase: w.phrase, score } }))
        if (w.heard.length) {
          const ms = score.notes.filter((n) => n.ms !== null).map((n) => Math.abs(n.ms!))
          saveAttempt({
            exercise: `ear-call-${w.kind}`,
            item: `Level ${w.level}: ${w.phrase.map((n) => n.degree).join(' ')}`,
            // The mic can pass an answer, never fail it.
            result: score.pitch === w.expected.length ? 'pass' : 'unsure',
            source: 'mic',
            ms: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : undefined,
            bpm: ref.current.bpm,
          }).catch((e) => console.warn('Could not save the attempt', e))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      run.stop()
      offMic()
      cancelAnimationFrame(raf)
      setSection(null)
    }
  }, [playing])

  return { section, answers, mic }
}
