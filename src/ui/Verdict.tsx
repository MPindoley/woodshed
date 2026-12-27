import type { HTMLAttributes, ReactNode } from 'react'
import { Check, Cross } from './Button'

/**
 * What happened to the last answer: a glyph, a bold headline and a quiet detail. The mic can pass (`pass`) or be
 * unsure (`unsure`); only the player marks a miss (`miss`). Put it inside a `Status` (or another role="status"
 * element that stays on the page), so screen readers announce it.
 */
export function Verdict({
  kind,
  title,
  detail,
  size = 'md',
  oneLine = false,
}: {
  kind: 'pass' | 'unsure' | 'miss' | 'info'
  title: ReactNode
  detail?: ReactNode
  size?: 'md' | 'lg'
  /** Cut a long detail short instead of wrapping it, so nothing below moves. */
  oneLine?: boolean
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
    <p className={`flex items-start gap-2 ${size === 'lg' ? 'text-xl' : 'text-base'}`}>
      {/* The glyph centres on the first line; a long detail wraps under the title, never into a column. */}
      {glyph && (
        <span aria-hidden className="flex h-[1lh] shrink-0 items-center">
          {glyph}
        </span>
      )}
      <span className={`flex min-w-0 items-baseline gap-x-2 gap-y-0.5 ${oneLine ? '' : 'flex-wrap'}`}>
        <span className={`font-extrabold ${oneLine ? 'shrink-0' : ''}`}>{title}</span>
        {detail && <span className={`text-muted ${oneLine ? 'truncate' : ''}`}>{detail}</span>}
      </span>
    </p>
  )
}

/**
 * A polite live region that stays on the page for a verdict that comes and goes: a region inserted together with its
 * text may never be announced. It reads out whole (`aria-atomic={false}` reads only what changed). While empty it is
 * out of the flow, so it adds no gap.
 */
export function Status({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div role="status" {...rest} className={`empty:absolute ${className}`} />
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
  /** xl: the hero of a screen (the session's countdown to the next block). */
  size?: 'md' | 'lg' | 'xl'
  className?: string
}) {
  const type = {
    md: 'text-4xl leading-none',
    lg: 'text-readout',
    xl: 'text-[7.5rem] leading-[0.85] tracking-[-0.02em] phone:text-[6rem]',
  }[size]
  return (
    <p className={`flex items-baseline gap-1.5 tabular-nums ${className}`}>
      <span className={`font-extrabold ${type}`}>{value}</span>
      {unit && <span className="text-base font-normal opacity-70">{unit}</span>}
    </p>
  )
}
