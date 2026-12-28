import type { ReactNode } from 'react'
import { Check, Cross } from './Button'

/** A rehearsal mark: a bold letter (or number) in a thin square box. `filled` marks where you are. */
export function Mark({
  children,
  filled,
  size = 'md',
}: {
  children: ReactNode
  filled?: boolean
  size?: 'sm' | 'md'
}) {
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center border border-current leading-none font-extrabold ${size === 'sm' ? 'size-[18px] text-xs' : 'size-6 text-[0.9375rem]'} ${filled ? 'bg-current [&>*]:text-[var(--mark-on)]' : ''}`}
    >
      <span>{children}</span>
    </span>
  )
}

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/**
 * The session as one engraved staff system: a measure per block, as wide as its minutes, rehearsal marks above,
 * finished measures hatched, a playhead in the current one and a final barline. `current` −1 shows the plan only.
 * Draws in currentColor, so it reads in the black cover band and on paper alike; set `--mark-on` to the ground.
 */
export function Staff({
  blocks,
  current,
  progress = 0,
}: {
  blocks: readonly { name: string; minutes: number }[]
  current: number
  /** How far through the current block, 0–1. */
  progress?: number
}) {
  const done = Math.max(0, current)
  const label =
    current < 0
      ? `Routine: ${blocks.map((b) => `${b.name} ${b.minutes} min`).join(', ')}`
      : `Block ${current + 1} of ${blocks.length}, ${blocks[current]?.name}; ${done} done`
  return (
    <div
      role="img"
      aria-label={label}
      className="grid pt-7 pl-2.5"
      // Never narrower than its mark: a 1-minute tune and a 1-minute question come side by side.
      style={{ gridTemplateColumns: blocks.map((b) => `minmax(1.25rem, ${b.minutes}fr)`).join(' ') }}
    >
      {blocks.map((_, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <div
            key={i}
            className="relative h-[25px] border-l border-current bg-[repeating-linear-gradient(currentColor_0_1px,transparent_1px_6px)]"
          >
            {state === 'done' && <span className="hatch absolute inset-0" />}
            {state === 'current' && (
              <>
                <span className="hatch absolute inset-y-0 left-0" style={{ width: `${progress * 100}%` }} />
                <span
                  className="absolute -top-1.5 -bottom-1.5 w-0.5 bg-current"
                  style={{ left: `${progress * 100}%` }}
                />
              </>
            )}
            {i === blocks.length - 1 && (
              <span className="absolute inset-y-0 right-0 w-[7px] border-r-4 border-l border-current" />
            )}
            <span
              className={`absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 ${state === 'done' ? 'opacity-60' : ''}`}
            >
              <Mark size="sm" filled={state === 'current'}>
                {LETTERS[i]}
              </Mark>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** The box of a step or a unit: hatched when done (a check, or `children`), filled where you are, thin until then. */
export function StepBox({ state, children }: { state: 'done' | 'current' | 'todo'; children?: ReactNode }) {
  const look = { done: 'hatch border-rule', current: 'border-ink bg-ink text-bg', todo: 'border-line' }[state]
  return (
    <span className={`inline-grid size-6 shrink-0 place-items-center border text-xs font-extrabold ${look}`}>
      {children ?? (state === 'done' && <Check className="size-3 text-ink" />)}
    </span>
  )
}

/**
 * Steps of one exercise (Name → Sing → Play): done steps hatched with a check (a cross for a missed one), the current
 * one filled. On a phone only the current step is named. A rule follows each step but the last, so a wrapped line
 * never starts with one.
 */
export function Stepper({
  steps,
  current,
  label,
  missed,
}: {
  steps: readonly string[]
  current: number
  label: string
  /** The done steps that were missed, by index. */
  missed?: readonly number[]
}) {
  return (
    <ol aria-label={label} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
      {steps.map((s, i) => (
        <li
          key={s}
          aria-current={i === current ? 'step' : undefined}
          className={`flex items-center gap-2 ${i < current ? 'text-muted' : i > current ? 'text-muted' : 'text-ink'}`}
        >
          <StepBox state={i === current ? 'current' : i < current ? 'done' : 'todo'}>
            {i >= current ? i + 1 : missed?.includes(i) ? <Cross className="size-3 text-ink" /> : undefined}
          </StepBox>
          <span className={i === current ? 'font-extrabold' : 'max-md:sr-only'}>{s}</span>
          {i < steps.length - 1 && <span aria-hidden className="h-px w-4 bg-line" />}
        </li>
      ))}
    </ol>
  )
}
