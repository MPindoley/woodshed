import { music } from './music'

const PARTS = /^([b#]?[1-7])(-?)(.*?)(\/[b#]?[1-7])?$/

/** Nashville number with its quality raised: 57 → 5⁷, 2-7 → 2⁻⁷ (a real minus), b7 → ♭7, 1maj7/3 → 1ᵐᵃʲ⁷/3. */
export function NumberLabel({ label }: { label: string }) {
  const m = PARTS.exec(label)
  if (!m) return <span>{music(label)}</span>
  const raised = (m[2] ? '−' : '') + m[3]
  return (
    <span className="tabular-nums">
      {music(m[1]!)}
      {raised && <sup className="ml-px text-[0.72em]">{music(raised)}</sup>}
      {m[4] && music(m[4])}
    </span>
  )
}

/** A chart as typed (1 5 (6- 4)), each number drawn by NumberLabel. Display only: the chart text stays ASCII. */
export function ChartLabel({ text }: { text: string }) {
  return text
    .trim()
    .split(/([\s()]+)/)
    .map((t, i) => (i % 2 ? t : t && <NumberLabel key={i} label={t} />))
}
