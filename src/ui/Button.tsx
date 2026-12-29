import { use, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Kbd } from './Kbd'
import { PedalOwnsPrimary } from './primary'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: black filled, the one main action; secondary: outlined; ghost: text only. */
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  /** The key or pedal that also does this (`ArrowRight`, `ArrowLeft`, `' '`, `1`…), shown as a keycap. */
  kbd?: string
  icon?: ReactNode
}

// Heights are minimums: on a narrow screen a long label wraps instead of overflowing.
const BASE =
  'inline-flex items-center justify-center gap-2.5 rounded-sm py-1.5 font-bold whitespace-nowrap select-none transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40 aria-disabled:opacity-40 phone:whitespace-normal'
const SIZE = {
  sm: 'min-h-9 px-3 text-sm pointer-coarse:min-h-11',
  md: 'min-h-11 px-4 text-base',
  lg: 'min-h-14 px-5 text-lg font-extrabold phone:px-3',
}
const VARIANT = {
  primary: 'border-[1.5px] border-ink bg-ink text-bg hover:bg-ink/85',
  secondary: 'border-[1.5px] border-ink text-ink hover:bg-ink/[0.07]',
  ghost: 'text-ink underline-offset-4 hover:underline',
}

/**
 * Every button in the app. One primary per screen. `aria-disabled` in place of `disabled` for one that stops working as it
 * is pressed: the browser takes the focus off a disabled button.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  kbd,
  icon,
  className = '',
  children,
  ...rest
}: Props) {
  const look = variant === 'primary' && use(PedalOwnsPrimary) ? 'secondary' : variant
  return (
    <button
      type="button"
      // The browser clicks again for every repeat of a held Enter: a drill's button counts it once, like its key.
      onKeyDown={kbd ? (e) => e.repeat && e.key === 'Enter' && e.preventDefault() : undefined}
      {...rest}
      className={`${BASE} ${SIZE[size]} ${VARIANT[look]} ${className}`}
    >
      {kbd && <Kbd k={kbd} />}
      {icon}
      {children}
    </button>
  )
}

/**
 * A drill's buttons. On a phone they sit in two columns like the pedal: the ← action on the left, the → action on
 * the right (a lone → button takes `phone:col-start-2`).
 */
export function Actions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 phone:grid phone:grid-cols-2 phone:items-stretch">
      {children}
    </div>
  )
}

/** A square 44 px button holding one icon; `label` is its accessible name. */
export function IconButton({
  label,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-grid size-11 shrink-0 place-items-center rounded-sm border border-current/25 transition-colors duration-150 hover:border-current aria-expanded:border-current ${className}`}
    >
      {children}
    </button>
  )
}

/**
 * A boxed choice: a chord in a progression, a card, a tile. `current` is boxed in heavy ink (where you are),
 * `selected` has a 2 px ink box and extrabold text (the chosen value; only the primary Button is filled),
 * `done` is quieter with a check.
 */
export function Chip({
  state = 'idle',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { state?: 'idle' | 'current' | 'selected' | 'done' }) {
  const look = {
    idle: 'border border-rule font-semibold text-ink hover:border-ink',
    current: 'border-[2.5px] border-ink font-semibold text-ink',
    selected: 'border-2 border-ink font-extrabold text-ink',
    done: 'border border-line font-semibold text-muted hover:border-ink',
  }[state]
  return (
    <button
      type="button"
      aria-current={state === 'current' ? 'step' : undefined}
      {...rest}
      className={`relative inline-flex min-h-11 min-w-11 flex-col items-center justify-center rounded-sm px-2.5 py-1 transition-colors duration-150 ${look} ${className}`}
    >
      {state === 'done' && <Check className="absolute top-1 left-1 size-2.5" />}
      {children}
    </button>
  )
}

export function Check({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
    >
      <path d="M2.5 8.5 6.2 12 13.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Cross({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
    >
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeLinecap="round" />
    </svg>
  )
}
