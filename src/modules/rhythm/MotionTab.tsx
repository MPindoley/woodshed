import { useMemo, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { Cross } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { useKeys } from '../../ui/useKeys'
import { BpmControl, PlayButton, TimingStrip } from './parts'
import { clampBpm, useRhythm } from './store'
import { useMetronome, useOffsets } from './useMetronome'

const COUNT = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']

/** A pick stroke: down (even steps) or up (odd steps). */
const Stroke = ({ up, size }: { up: boolean; size?: number }) => (
  <Icon name="arrow-right" size={size} className={up ? '-rotate-90' : 'rotate-90'} />
)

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
  const toggle = () => setPlaying((p) => !p)
  useKeys({
    ' ': toggle,
    ArrowRight: toggle,
    // From the store, not this render: two quick presses both count.
    ArrowUp: () => useRhythm.setState((s) => ({ motionBpm: clampBpm(s.motionBpm + 1) })),
    ArrowDown: () => useRhythm.setState((s) => ({ motionBpm: clampBpm(s.motionBpm - 1) })),
  })
  const flip = (i: number) => set({ pattern: pattern.map((hit, j) => (j === i ? !hit : hit)) })

  return (
    <>
      <section aria-label="Strum pattern" className="flex flex-col gap-3">
        <p className="text-base text-muted">
          Down on every number and &amp;, up on every e and a. Tap a step to switch it between a strum and a
          muted scratch.
        </p>
        {/* One group per beat: 4 beats in a row, 2 rows of 8 steps on a phone. */}
        <div className="grid grid-cols-4 gap-2 phone:grid-cols-2">
          {[0, 1, 2, 3].map((beat) => (
            <div key={beat} className="grid grid-cols-4 gap-1">
              {pattern.slice(beat * 4, beat * 4 + 4).map((hit, k) => {
                const i = beat * 4 + k
                const now = step === i
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={hit}
                    aria-label={`${COUNT[i]}: ${i % 2 ? 'up' : 'down'}, ${hit ? 'strum' : 'muted'}`}
                    onClick={() => flip(i)}
                    className={`flex flex-col items-center gap-1 rounded-sm pt-1.5 pb-2 ${now ? 'border-[3px] border-ink' : 'border border-line hover:border-ink'}`}
                  >
                    <span className={`text-base ${k === 0 ? 'font-extrabold' : 'text-muted'}`}>
                      {COUNT[i]}
                    </span>
                    <Stroke up={i % 2 === 1} />
                    <span aria-hidden className="grid h-4 place-items-center">
                      {hit ? (
                        <span className="block h-3 w-5 bg-ink" />
                      ) : (
                        <Cross className="size-3.5 text-muted" />
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-muted">
          <span className="flex items-center gap-2">
            <span aria-hidden className="block h-3 w-5 bg-ink" /> strum the chord
          </span>
          <span className="flex items-center gap-2">
            <Cross className="size-3.5" /> muted scratch (fret hand relaxed on the strings)
          </span>
        </p>
        <p className="flex min-h-14 items-center gap-3 text-display font-extrabold" aria-hidden>
          {step !== null && (
            <>
              <Stroke up={step % 2 === 1} size={44} />
              {step % 2 ? 'Up' : 'Down'} · {pattern[step] ? 'strum' : 'mute'}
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
      {micOn && <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />}
      <Disclosure label="Click options">
        <Toggle
          label="Click on 2 and 4 only"
          checked={backbeat}
          onChange={(v) => set({ motionBackbeat: v })}
        />
      </Disclosure>
    </>
  )
}
