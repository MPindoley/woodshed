import { useEffect, useRef, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'

const LABEL = 'text-sm font-semibold text-muted'
const FRAME = 'rounded-sm border border-rule bg-bg px-3 text-ink hover:border-ink'
const BOX = `h-11 text-base ${FRAME}`

export function Select<T extends string | number>(props: {
  label: string
  value: T
  options: readonly T[] | readonly (readonly [T, string])[]
  onChange: (v: T) => void
  /** Label beside the box instead of above it. */
  inline?: boolean
}) {
  const pairs = props.options.map((o) => (Array.isArray(o) ? o : [o, String(o)]) as readonly [T, string])
  return (
    <label className={`flex gap-1.5 ${LABEL} ${props.inline ? 'items-center gap-2' : 'flex-col'}`}>
      {props.label}
      <span className="relative inline-flex">
        <select
          className={`${BOX} w-full appearance-none pr-9 font-semibold`}
          value={String(props.value)}
          onChange={(e) => props.onChange(pairs.find(([v]) => String(v) === e.target.value)![0])}
        >
          {pairs.map(([value, text]) => (
            <option key={String(value)} value={String(value)}>
              {text}
            </option>
          ))}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-ink"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M3.5 6 8 10.5 12.5 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  )
}

/** A text field with its label above; `lg` for a field that is the task itself (the Harmony chart). */
export function TextInput({
  label,
  size = 'md',
  className = '',
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { label: ReactNode; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? `h-14 text-2xl font-bold ${FRAME}` : `${BOX} font-normal`
  return (
    <label className={`flex flex-col gap-1.5 ${LABEL}`}>
      {label}
      <input {...rest} className={`${box} placeholder:text-muted ${className}`} />
    </label>
  )
}

/** A titled section of a page, set off by a ruled line above it (no box). */
export function Panel({
  title,
  children,
  ref,
}: {
  title: string
  children: ReactNode
  ref?: Ref<HTMLElement>
}) {
  return (
    <section ref={ref} className="flex flex-col gap-4 border-t border-ink pt-3">
      <h2 className="text-lg font-extrabold text-balance">{title}</h2>
      {children}
    </section>
  )
}

// Set by a press on a page's tab, which may redraw the whole page and its tab row with it.
let tabPressed = false

/**
 * A small set of choices; the pressed one is the value. `tabs` is the page-level mode switch (an underlined row);
 * the default is a row of boxes, the chosen one in a 2 px ink box with extrabold text.
 */
export function Segmented<T extends string | number>(props: {
  label: string
  value: T
  options: readonly T[] | readonly (readonly [T, string])[]
  onChange: (v: T) => void
  variant?: 'boxes' | 'tabs'
  disabled?: boolean
}) {
  const tabs = props.variant === 'tabs'
  const row = useRef<HTMLDivElement>(null)
  // A tab row that overflows on a phone keeps the chosen tab in view.
  useEffect(() => {
    if (!tabs) return
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
    const chosen = row.current?.querySelector<HTMLElement>('[aria-pressed=true]')
    // One that fits stays put: a row further down its page would pull the page to it.
    if (row.current!.scrollWidth > row.current!.clientWidth)
      chosen?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: smooth ? 'smooth' : 'auto',
      })
    // The redrawn row takes back the focus the pressed tab had.
    if (tabPressed && document.activeElement === document.body) chosen?.focus({ preventScroll: true })
    tabPressed = false
  }, [tabs, props.value])
  return (
    <div
      role="group"
      aria-label={props.label}
      className={`flex max-w-full flex-col gap-1.5 ${LABEL} phone:w-full ${tabs ? 'border-b border-line' : ''}`}
    >
      <span className={tabs ? 'sr-only' : ''}>{props.label}</span>
      {/* Wraps where it doesn't fit; on a phone, one row that scrolls sideways, instead of a wall of buttons. Its
          padding, taken back by a negative margin, is room for the focus ring, which the scroller would otherwise
          clip; a tab row runs out to the screen edge (the page's 16 px margin), so a tab is never cut off at the
          margin. Keyboard focus brings a choice half-hidden at the edge fully into view (a tap never scrolls). */}
      <div
        ref={row}
        onFocus={(e) =>
          e.target.matches(':focus-visible') &&
          e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }
        className={`flex flex-wrap phone:flex-nowrap phone:overflow-x-auto phone:[contain:inline-size] ${tabs ? 'gap-x-5 phone:-mx-4 phone:-my-1.5 phone:scroll-px-4 phone:px-4 phone:py-1.5' : 'gap-1.5 phone:-m-1.5 phone:scroll-px-1.5 phone:p-1.5'}`}
      >
        {props.options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, String(o)]
          const on = value === props.value
          return (
            <button
              key={String(value)}
              type="button"
              aria-pressed={on}
              disabled={props.disabled}
              onClick={() => {
                tabPressed = tabs
                props.onChange(value as T)
              }}
              className={
                tabs
                  ? `-mb-px h-11 min-w-11 shrink-0 border-b-[3px] text-base whitespace-nowrap transition-colors duration-150 ${on ? 'border-ink font-extrabold text-ink' : 'border-transparent font-semibold text-muted hover:text-ink'}`
                  : `h-11 min-w-11 shrink-0 rounded-sm px-3.5 text-base whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40 ${on ? 'border-2 border-ink font-extrabold text-ink' : 'border border-rule font-semibold text-ink hover:border-ink'}`
              }
            >
              {text}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-base text-ink">
      <input
        type="checkbox"
        className="size-5 rounded-sm"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      {props.label}
    </label>
  )
}
