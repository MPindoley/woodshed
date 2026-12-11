import { useMemo, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { Toggle } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { BpmControl, PlayButton, TimingStrip } from './parts'
import { clampBpm, useRhythm } from './store'
import { useMetronome, useOffsets } from './useMetronome'

const COUNT = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']

/** Constant-motion 16ths: the pick hand never stops; each stroke either strums or scratches muted strings. */
export function MotionTab() {
  const { motionBpm: bpm, motionBackbeat: backbeat, pattern, volume, set } = useRhythm()
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  const cfg = useMemo<MetronomeConfig>(
    () => ({ bpm, beats: 4, subdivision: 4, silentSubs: true, accent: !backbeat, backbeat }),
    [bpm, backbeat],
  )
  const { run, click } = useMetronome(playing ? cfg : null, volume)
  const { offsets, clear, calibrated } = useOffsets(run, playing && micOn)
  const step = click ? click.beat * 4 + click.sub : null
  useKeys({
    ' ': () => setPlaying((p) => !p),
    ArrowRight: () => setPlaying((p) => !p),
    ArrowUp: () => set({ motionBpm: clampBpm(bpm + 1) }),
    ArrowDown: () => set({ motionBpm: clampBpm(bpm - 1) }),
  })
  const toggle = (i: number) => set({ pattern: pattern.map((hit, j) => (j === i ? !hit : hit)) })

  return (
    <>
      <Controls>
        <PlayButton playing={playing} onClick={() => setPlaying((p) => !p)} />
        <BpmControl bpm={bpm} onChange={(v) => set({ motionBpm: v })} />
        <Toggle
          label="Click on 2 and 4 only"
          checked={backbeat}
          onChange={(v) => set({ motionBackbeat: v })}
        />
      </Controls>
      <section
        aria-label="Strum pattern"
        className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-6"
      >
        <p className="text-base text-muted">
          Down on every number and &amp;, up on every e and a. Click a step to switch it between a strum and a
          muted scratch.
        </p>
        <div className="grid grid-cols-16 gap-1">
          {pattern.map((hit, i) => {
            const now = step === i
            return (
              <button
                key={i}
                type="button"
                aria-pressed={hit}
                aria-label={`${COUNT[i]}: ${i % 2 ? 'up' : 'down'}, ${hit ? 'strum' : 'muted'}`}
                onClick={() => toggle(i)}
                className={`flex flex-col items-center gap-1 rounded-md border-2 py-2 ${now ? 'border-accent' : 'border-line'} ${i % 4 === 0 ? 'bg-bg' : ''}`}
              >
                <span className="text-sm text-muted">{COUNT[i]}</span>
                <span className={`text-2xl ${now ? 'text-accent' : 'text-ink'}`} aria-hidden>
                  {i % 2 ? '↑' : '↓'}
                </span>
                <span className="text-lg font-semibold" aria-hidden>
                  {hit ? '■' : '×'}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-base text-muted">
          ■ strum the chord · × muted scratch (fret hand relaxed on the strings)
        </p>
        <p className="text-5xl font-semibold" aria-hidden>
          {step === null ? '' : `${step % 2 ? '↑ up' : '↓ down'} · ${pattern[step] ? 'strum' : 'mute'}`}
        </p>
      </section>
      {micOn && <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />}
    </>
  )
}
