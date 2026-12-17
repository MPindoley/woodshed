import type { ReactNode } from 'react'
import { Check, Cross } from './Button'

/**
 * What happened to the last answer: a glyph, a bold headline and a quiet detail. The mic can pass (`pass`) or be
 * unsure (`unsure`); only the player marks a miss (`miss`). Announced politely to screen readers.
 */
export function Verdict({
  kind,
  title,
  detail,
  size = 'md',
}: {
  kind: 'pass' | 'unsure' | 'miss' | 'info'
  title: ReactNode
  detail?: ReactNode
  size?: 'md' | 'lg'
}) {
  const glyph = {
    pass: <Check className={size === 'lg' ? 'size-6' : 'size-4'} />,
    miss: <Cross className={size === 'lg' ? 'size-6' : 'size-4'} />,
    unsure: (
      <span
        className={`inline-grid place-items-center rounded-full border-[1.5px] border-current font-extrabold ${size === 'lg' ? 'size-6 text-sm' : 'size-4 text-[0.625rem]'}`}
      >
        ?
      </span>
    ),
    info: null,
  }[kind]
  return (
    <p role="status" className={`flex items-baseline gap-2 ${size === 'lg' ? 'text-xl' : 'text-base'}`}>
      {glyph && (
        <span aria-hidden className="self-center">
          {glyph}
        </span>
      )}
      <span className="font-extrabold">{title}</span>
      {detail && <span className="text-muted">{detail}</span>}
    </p>
  )
}

/** A big tabular number (a timer, bpm, a time, cents) with a small unit after it. */
export function Readout({
  value,
  unit,
  size = 'lg',
  className = '',
}: {
  value: ReactNode
  unit?: ReactNode
  size?: 'md' | 'lg'
  className?: string
}) {
  return (
    <p className={`flex items-baseline gap-1.5 tabular-nums ${className}`}>
      <span className={`font-extrabold ${size === 'lg' ? 'text-readout' : 'text-4xl leading-none'}`}>
        {value}
      </span>
      {unit && <span className="text-base font-normal opacity-70">{unit}</span>}
    </p>
  )
}
