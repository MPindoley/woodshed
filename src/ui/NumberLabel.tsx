const PARTS = /^([b#]?[1-7])(-?)(.*?)(\/[b#]?[1-7])?$/

/** Nashville number with its quality suffix raised: 57 → 5⁷, 2-7 → 2-⁷, 1maj7/3 → 1ᵐᵃʲ⁷/3. */
export function NumberLabel({ label }: { label: string }) {
  const m = PARTS.exec(label)
  if (!m) return <span>{label}</span>
  return (
    <span className="tabular-nums">
      {m[1]}
      {m[2]}
      {m[3] && <sup className="text-[0.7em]">{m[3]}</sup>}
      {m[4]}
    </span>
  )
}
