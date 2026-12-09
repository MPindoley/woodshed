import type { ReactNode } from 'react'

export function Select<T extends string>(props: {
  label: string
  value: T
  options: readonly T[] | readonly [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-sm text-muted">
      {props.label}
      <select
        className="rounded-md border border-line bg-bg px-2 py-1.5 text-base text-ink"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
      >
        {props.options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, o]
          return (
            <option key={value} value={value}>
              {text}
            </option>
          )
        })}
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
