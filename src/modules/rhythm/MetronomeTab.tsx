import { useMemo, useState } from 'react'
import { bpmAt, type MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { Readout } from '../../ui/Verdict'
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
  const toggle = () => setPlaying((p) => !p)
  useKeys({
    ' ': toggle,
    ArrowRight: toggle,
    // From the store, not this render: two quick presses both count.
    ArrowUp: () => useRhythm.setState((s) => ({ bpm: clampBpm(s.bpm + 1) })),
    ArrowDown: () => useRhythm.setState((s) => ({ bpm: clampBpm(s.bpm - 1) })),
  })
  const gapped = !!click && useGap && click.bar % (gap.on + gap.off) >= gap.on

  return (
    <>
      {/* On a short landscape screen the beat sits beside the tempo and Start. */}
      <div className="flex flex-col gap-6 short:grid short:grid-cols-2 short:items-start short:gap-x-8 short:gap-y-4">
        <section aria-label="Beat" className="flex max-w-lg flex-col gap-4 short:row-span-2">
          <div className="flex min-h-12 items-end justify-between gap-4">
            {click ? (
              <Readout value={click.beat + 1} unit={`of ${beats}`} />
            ) : (
              <p className="text-lg text-muted">
                {beats} beats a bar · start the click and the beat shows here.
              </p>
            )}
            <p className="text-right text-lg tabular-nums" aria-live="polite">
              {click && <span className="text-muted">Bar {click.bar + 1}</span>}
              {click && cfg.ramp && (
                <span className="block font-extrabold">Now {bpmAt(cfg, click.bar)} bpm</span>
              )}
              {gapped && <span className="block font-extrabold">Silent bar: keep playing</span>}
            </p>
          </div>
          <BeatLights
            size="lg"
            beats={beats}
            click={click}
            accent={accent && !backbeat}
            silent={(b) => backbeat && b % 2 === 0}
          />
        </section>
        <BpmControl size="lg" bpm={bpm} onChange={(v) => r.set({ bpm: v })} />
        <PlayButton
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          playing={playing}
          onClick={toggle}
          className="self-start phone:self-stretch"
        />
      </div>
      {micOn && <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />}
      <Disclosure label="Click options">
        <Controls>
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
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={r.volume}
              onChange={(e) => r.set({ volume: Number(e.target.value) })}
              className="h-11 w-40 accent-[var(--color-ink)]"
            />
          </label>
        </Controls>
        <div className="flex flex-col">
          <Toggle label="Accent beat 1" checked={accent} onChange={(v) => r.set({ accent: v })} />
          <Toggle label="Click on 2 and 4 only" checked={backbeat} onChange={(v) => r.set({ backbeat: v })} />
          <Toggle label="Gap click: silent bars" checked={useGap} onChange={(v) => r.set({ useGap: v })} />
          {useGap && (
            <div className="pb-2 pl-8">
              <Controls>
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
              </Controls>
            </div>
          )}
          <Toggle label="Speed up" checked={useRamp} onChange={(v) => r.set({ useRamp: v })} />
          {useRamp && (
            <div className="pl-8">
              <Controls>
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
                  options={Array.from({ length: 28 }, (_, i) => 40 + i * 10).map(
                    (n) => [n, `${n} bpm`] as const,
                  )}
                  onChange={(v) => r.set({ ramp: { ...ramp, to: v } })}
                />
              </Controls>
            </div>
          )}
        </div>
      </Disclosure>
    </>
  )
}
