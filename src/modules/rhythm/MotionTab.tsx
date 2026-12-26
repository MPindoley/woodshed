import { useMemo, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { MUTING_DRILLS, strokes, type Stroke } from '../../practice/comping'
import { Cross } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select, Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { useKeys } from '../../ui/useKeys'
import { BpmControl, PlayButton, TimingStrip } from './parts'
import { clampBpm, useRhythm } from './store'
import { useMetronome, useOffsets } from './useMetronome'

const COUNT = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']

/** A pick stroke: down (even steps) or up (odd steps). */
const Arrow = ({ up, size }: { up: boolean; size?: number }) => (
  <Icon name="arrow-right" size={size} className={up ? '-rotate-90' : 'rotate-90'} />
)

const NEXT: Record<Stroke, Stroke> = { strum: 'mute', mute: 'rest', rest: 'strum' }
const WORD: Record<Stroke, string> = { strum: 'strum', mute: 'muted', rest: 'rest' }

/** What a step does, by shape: a solid bar strums, a cross is muted, a hairline is a rest. */
const Glyph = ({ stroke }: { stroke: Stroke }) =>
  stroke === 'strum' ? (
    <span aria-hidden className="block h-3 w-5 bg-ink" />
  ) : stroke === 'mute' ? (
    <Cross className="size-3.5 text-muted" />
  ) : (
    <span aria-hidden className="block h-0.5 w-5 bg-rule" />
  )

/**
 * Constant-motion 16ths: the pick hand never stops; each stroke strums, scratches muted strings, or swings past
 * them (a rest). The muting drills are ready-made grids.
 */
export function MotionTab({ onHit }: { onHit: (ms: number) => void }) {
  const { motionBpm: bpm, motionBackbeat: backbeat, pattern, volume, set } = useRhythm()
  const micOn = useMic((m) => m.status === 'on')
  const [playing, setPlaying] = useState(false)
  const cfg = useMemo<MetronomeConfig>(
    () => ({ bpm, beats: 4, subdivision: 4, silentSubs: true, accent: !backbeat, backbeat }),
    [bpm, backbeat],
  )
  const { run, click } = useMetronome(playing ? cfg : null, volume)
  const { offsets, clear, calibrated } = useOffsets(run, playing && micOn, onHit)
  const drill = MUTING_DRILLS.find((d) => strokes(d.grid).every((x, i) => x === pattern[i]))
  const step = click ? click.beat * 4 + click.sub : null
  const toggle = () => setPlaying((p) => !p)
  useKeys({
    ' ': toggle,
    ArrowRight: toggle,
    // From the store, not this render: two quick presses both count.
    ArrowUp: () => useRhythm.setState((s) => ({ motionBpm: clampBpm(s.motionBpm + 1) })),
    ArrowDown: () => useRhythm.setState((s) => ({ motionBpm: clampBpm(s.motionBpm - 1) })),
  })
  const drills = MUTING_DRILLS.map((d) => [d.id, d.title] as const)
  const pick = (id: string) => set({ pattern: strokes(MUTING_DRILLS.find((d) => d.id === id)!.grid) })
  const flip = (i: number) => set({ pattern: pattern.map((x, j) => (j === i ? NEXT[x] : x)) })

  return (
    <>
      <section aria-label="Strum pattern" className="flex flex-col gap-3">
        <div className="phone:hidden">
          <Segmented label="Drill" value={drill?.id ?? ''} options={drills} onChange={pick} />
        </div>
        {/* A phone has no room for the drill row: a select, which also names your own grid. */}
        <div className="hidden phone:block">
          <Select
            label="Drill"
            value={drill?.id ?? ''}
            options={drill ? drills : [...drills, ['', 'Your own grid'] as const]}
            onChange={(id) => id && pick(id)}
          />
        </div>
        <p className="max-w-3xl text-lg">{drill ? drill.line : 'Your own grid.'}</p>
        {/* One group per beat. Under a finger every step is at least 44 px wide, so the beats go 2 and 2 where 4 don't
            fit; a mouse on a small laptop keeps the one row, and Start on the first screen. */}
        <div className="@container">
          <div className="grid grid-cols-2 gap-2 @min-[48rem]:grid-cols-4 md:pointer-fine:grid-cols-4">
            {[0, 1, 2, 3].map((beat) => (
              <div key={beat} className="grid grid-cols-4 gap-[3px]">
                {pattern.slice(beat * 4, beat * 4 + 4).map((x, k) => {
                  const i = beat * 4 + k
                  const now = step === i
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-label={`${COUNT[i]}: ${i % 2 ? 'up' : 'down'}, ${WORD[x]}`}
                      onClick={() => flip(i)}
                      className={`flex flex-col items-center gap-1 rounded-sm pt-1.5 pb-2 ${now ? 'border-[3px] border-ink' : 'border border-line hover:border-ink'}`}
                    >
                      <span className={`text-base ${k === 0 ? 'font-extrabold' : 'text-muted'}`}>
                        {COUNT[i]}
                      </span>
                      <span className={x === 'rest' ? 'opacity-35' : ''}>
                        <Arrow up={i % 2 === 1} />
                      </span>
                      <span aria-hidden className="grid h-4 place-items-center">
                        <Glyph stroke={x} />
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="flex min-h-14 items-center gap-3 text-display font-extrabold" aria-hidden>
          {step !== null && (
            <>
              <Arrow up={step % 2 === 1} size={44} />
              {step % 2 ? 'Up' : 'Down'} · {{ strum: 'strum', mute: 'mute', rest: 'miss' }[pattern[step]!]}
            </>
          )}
        </p>
      </section>
      <div className="flex flex-col gap-6 short:grid short:grid-cols-2 short:items-center short:gap-x-8">
        <BpmControl size="lg" bpm={bpm} onChange={(v) => set({ motionBpm: v })} />
        <PlayButton
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          playing={playing}
          onClick={toggle}
          className="self-start phone:self-stretch"
        />
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-base text-muted">
          Down on every number and &amp;, up on every e and a. Tap a step to change it: strum, muted, rest.
        </p>
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-muted">
          <span className="flex items-center gap-2">
            <Glyph stroke="strum" /> strum the chord
          </span>
          <span className="flex items-center gap-2">
            <Glyph stroke="mute" /> muted
          </span>
          <span className="flex items-center gap-2">
            <Glyph stroke="rest" /> rest: swing past the strings
          </span>
        </p>
      </div>
      {/* Calibrated, the page's rush-and-drag histogram shows every hit. */}
      {micOn && !calibrated && <TimingStrip offsets={offsets} calibrated={false} onClear={clear} />}
      <Disclosure label="Click options" summary={backbeat ? 'click on 2 and 4' : 'click on every beat'}>
        <Toggle
          label="Click on 2 and 4 only"
          checked={backbeat}
          onChange={(v) => set({ motionBackbeat: v })}
        />
      </Disclosure>
    </>
  )
}
