import { useMemo, useState } from 'react'
import { bpmAt, onBackbeat, type MetronomeConfig } from '../../audio/metronome'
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
/** 6/8 and 7/8: the beats are 8ths, grouped for the accents. */
const GROUPS: Record<number, number[]> = { 6: [3, 3], 7: [2, 2, 3] }
const METERS = [
  ...[2, 3, 4, 5, 6, 7].map((n) => [String(n), `${n} beats`] as const),
  ['6/8', '6/8 (3+3)'],
  ['7/8', '7/8 (2+2+3)'],
] as const
const SUBS = [
  [1, 'Quarters'],
  [2, '8ths'],
  [3, 'Triplets'],
  [4, '16ths'],
] as const
/** In 6/8 and 7/8 a beat is an 8th, so each choice is half as long. */
const GROUPED_SUBS = [
  [1, '8ths'],
  [2, '16ths'],
  [3, '16th triplets'],
  [4, '32nds'],
] as const
const swingWord = (s: number) =>
  s === 50 ? 'straight' : Math.abs(s - 200 / 3) < 1 ? 'triplet feel' : `${s}%`

export function MetronomeTab({ onHit }: { onHit: (ms: number) => void }) {
  const r = useRhythm()
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  const { bpm, beats, subdivision, accent, useGap, gap, useRamp, ramp } = r
  const groups = r.grouped ? GROUPS[beats] : undefined
  const subs = groups ? GROUPED_SUBS : SUBS
  // Swing moves the off-beat 8ths or 16ths: quarters and triplets have none.
  const swings = subdivision === 2 || subdivision === 4
  const swing = swings ? r.swing : 50
  // Only a bar of 2, 4 or 6/8 has a backbeat.
  const backbeats = groups ? (beats === 6 ? '8th 4' : null) : ({ 2: '2', 4: '2 and 4' }[beats] ?? null)
  const backbeat = r.backbeat && !!backbeats
  const climbs = useRamp && ramp.to > bpm
  const cfg = useMemo<MetronomeConfig>(
    () => ({
      bpm,
      beats,
      groups,
      subdivision,
      swing,
      accent,
      backbeat,
      gap: useGap ? gap : undefined,
      ramp: useRamp ? ramp : undefined,
    }),
    [bpm, beats, groups, subdivision, swing, accent, backbeat, useGap, gap, useRamp, ramp],
  )
  const { run, click } = useMetronome(playing ? cfg : null, r.volume)
  const { offsets, clear, calibrated } = useOffsets(run, playing && micOn, onHit)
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
                {groups ? `${beats}/8` : `${beats} beats a bar`} · start the click and the beat shows here.
              </p>
            )}
            <p className="text-right text-lg tabular-nums" aria-live="polite">
              {click && <span className="text-muted">Bar {click.bar + 1}</span>}
              {click && climbs && (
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
            groups={groups}
            silent={(b) => backbeat && !onBackbeat({ groups }, b)}
          />
        </section>
        <div className="flex flex-col gap-2">
          <BpmControl size="lg" bpm={bpm} onChange={(v) => r.set({ bpm: v })} />
          {groups && (
            <p className="max-w-lg text-sm text-muted">
              The bpm counts 8ths.
              {beats === 6 &&
                ` The band counts 6/8 in dotted quarters, so ${bpm} here is ${Math.round(bpm / 3)} there.`}
            </p>
          )}
        </div>
        <PlayButton
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          playing={playing}
          onClick={toggle}
          className="self-start phone:self-stretch"
        />
      </div>
      {/* Calibrated, the page's rush-and-drag histogram shows every hit. */}
      {micOn && !calibrated && <TimingStrip offsets={offsets} calibrated={false} onClear={clear} />}
      <Disclosure
        label="Click options"
        summary={[
          groups ? `${beats}/8` : `${beats} beats`,
          subs.find(([v]) => v === subdivision)![1].toLowerCase(),
          swings && `swing ${swingWord(swing)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <Controls>
          <Select
            label="Meter"
            value={groups ? `${beats}/8` : String(beats)}
            options={METERS}
            onChange={(v) => r.set({ beats: parseInt(v), grouped: v.endsWith('/8') })}
          />
          <Segmented
            label="Clicks per beat"
            value={subdivision}
            options={subs}
            onChange={(v) => r.set({ subdivision: v })}
          />
          {swings && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
              <span>
                Swing · <span className="text-ink">{swingWord(swing)}</span>
              </span>
              <input
                type="range"
                min={50}
                max={75}
                step={1}
                value={swing}
                aria-valuetext={swingWord(swing)}
                onChange={(e) => r.set({ swing: Number(e.target.value) })}
                className="h-11 w-48"
              />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={r.volume}
              onChange={(e) => r.set({ volume: Number(e.target.value) })}
              className="h-11 w-40"
            />
          </label>
        </Controls>
        <div className="flex flex-col">
          <Toggle label="Accent beat 1" checked={accent} onChange={(v) => r.set({ accent: v })} />
          {backbeats && (
            <Toggle
              label={`Click on ${backbeats} only`}
              checked={backbeat}
              onChange={(v) => r.set({ backbeat: v })}
            />
          )}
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
              {!climbs && (
                <p className="pt-2 text-sm text-muted">
                  The click is at {bpm} bpm already, so it stays there. Pick a higher “Up to” to speed up.
                </p>
              )}
            </div>
          )}
        </div>
      </Disclosure>
    </>
  )
}
