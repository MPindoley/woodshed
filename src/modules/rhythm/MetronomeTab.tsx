import { useMemo, useState } from 'react'
import { bpmAt, type MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { BeatLights, BpmControl, PlayButton, TimingStrip } from './parts'
import { clampBpm, useRhythm } from './store'
import { useMetronome, useOffsets } from './useMetronome'

const BARS = [1, 2, 4, 8] as const

export function MetronomeTab() {
  const r = useRhythm()
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  const { bpm, beats, subdivision, accent, backbeat, useGap, gap, useRamp, ramp } = r
  const cfg = useMemo<MetronomeConfig>(
    () => ({
      bpm,
      beats,
      subdivision,
      accent,
      backbeat,
      gap: useGap ? gap : undefined,
      ramp: useRamp && ramp.to > bpm ? ramp : undefined,
    }),
    [bpm, beats, subdivision, accent, backbeat, useGap, gap, useRamp, ramp],
  )
  const { run, click } = useMetronome(playing ? cfg : null, r.volume)
  const { offsets, clear, calibrated } = useOffsets(run, playing && micOn)
  useKeys({
    ' ': () => setPlaying((p) => !p),
    ArrowRight: () => setPlaying((p) => !p),
    ArrowUp: () => r.set({ bpm: clampBpm(bpm + 1) }),
    ArrowDown: () => r.set({ bpm: clampBpm(bpm - 1) }),
  })
  const gapped = !!click && useGap && click.bar % (gap.on + gap.off) >= gap.on

  return (
    <>
      <Controls>
        <PlayButton playing={playing} onClick={() => setPlaying((p) => !p)} />
        <BpmControl bpm={bpm} onChange={(v) => r.set({ bpm: v })} />
        <Select
          label="Beats per bar"
          value={beats}
          options={[2, 3, 4, 5, 6, 7]}
          onChange={(v) => r.set({ beats: v })}
        />
        <Segmented
          label="Clicks per beat"
          value={subdivision}
          options={[
            [1, 'Quarters'],
            [2, '8ths'],
            [3, 'Triplets'],
            [4, '16ths'],
          ]}
          onChange={(v) => r.set({ subdivision: v })}
        />
        <label className="flex flex-col gap-1 text-sm text-muted">
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={r.volume}
            onChange={(e) => r.set({ volume: Number(e.target.value) })}
            className="w-32 accent-[var(--color-accent)]"
          />
        </label>
      </Controls>
      <Controls>
        <Toggle label="Accent beat 1" checked={accent} onChange={(v) => r.set({ accent: v })} />
        <Toggle label="Click on 2 and 4 only" checked={backbeat} onChange={(v) => r.set({ backbeat: v })} />
        <Toggle label="Gap click" checked={useGap} onChange={(v) => r.set({ useGap: v })} />
        {useGap && (
          <>
            <Select
              label="Bars on"
              value={gap.on}
              options={BARS}
              onChange={(v) => r.set({ gap: { ...gap, on: v } })}
            />
            <Select
              label="Bars off"
              value={gap.off}
              options={BARS}
              onChange={(v) => r.set({ gap: { ...gap, off: v } })}
            />
          </>
        )}
        <Toggle label="Speed up" checked={useRamp} onChange={(v) => r.set({ useRamp: v })} />
        {useRamp && (
          <>
            <Select
              label="By"
              value={ramp.step}
              options={[1, 2, 4, 5, 10].map((n) => [n, `+${n} bpm`] as const)}
              onChange={(v) => r.set({ ramp: { ...ramp, step: v } })}
            />
            <Select
              label="Every"
              value={ramp.every}
              options={BARS.map((n) => [n, `${n} bar${n > 1 ? 's' : ''}`] as const)}
              onChange={(v) => r.set({ ramp: { ...ramp, every: v } })}
            />
            <Select
              label="Up to"
              value={ramp.to}
              options={Array.from({ length: 28 }, (_, i) => 40 + i * 10).map((n) => [n, `${n} bpm`] as const)}
              onChange={(v) => r.set({ ramp: { ...ramp, to: v } })}
            />
          </>
        )}
      </Controls>
      <section
        aria-label="Beat"
        className="flex flex-wrap items-center gap-6 rounded-xl border border-line bg-panel p-6"
      >
        <BeatLights
          beats={beats}
          click={click}
          accent={accent && !backbeat}
          silent={(b) => backbeat && b % 2 === 0}
        />
        <p className="text-lg text-muted tabular-nums">
          {!click
            ? 'Space or → starts and stops.'
            : `Bar ${click.bar + 1}${cfg.ramp ? ` · ${bpmAt(cfg, click.bar)} bpm` : ''}${gapped ? ' · silent bar: keep playing' : ''}`}
        </p>
      </section>
      {micOn && <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />}
    </>
  )
}
