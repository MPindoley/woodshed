import type { ReactNode } from 'react'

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
    <label className={`flex gap-1 text-sm text-muted ${props.inline ? 'items-center gap-2' : 'flex-col'}`}>
      {props.label}
      <select
        className="rounded-md border border-line bg-bg px-2 py-1.5 text-base text-ink"
        value={String(props.value)}
        onChange={(e) => props.onChange(pairs.find(([v]) => String(v) === e.target.value)![0])}
      >
        {pairs.map(([value, text]) => (
          <option key={String(value)} value={String(value)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5">
      <h2 className="text-lg font-semibold text-accent">{title}</h2>
      {children}
    </section>
  )
}

/** Big toggle buttons for a small set of choices; the pressed one is the value. */
export function Segmented<T extends string | number>(props: {
  label: string
  value: T
  options: readonly T[] | readonly (readonly [T, string])[]
  onChange: (v: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={props.label}
      className="flex max-w-full flex-col gap-1 text-sm text-muted phone:w-full"
    >
      {props.label}
      {/* One row that scrolls sideways on a phone, instead of wrapping into a wall of buttons. */}
      <div className="flex flex-wrap gap-1 phone:flex-nowrap phone:overflow-x-auto phone:[contain:inline-size]">
        {props.options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, String(o)]
          const on = value === props.value
          return (
            <button
              key={String(value)}
              type="button"
              aria-pressed={on}
              onClick={() => props.onChange(value as T)}
              className={`shrink-0 rounded-md border px-3 py-1.5 text-base whitespace-nowrap ${on ? 'border-accent bg-accent text-bg' : 'border-line text-ink hover:border-muted'}`}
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
    <label className="flex items-center gap-2 text-base text-ink phone:min-h-11">
      <input
        type="checkbox"
        className="size-5 accent-[var(--color-accent)]"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      {props.label}
    </label>
  )
}
