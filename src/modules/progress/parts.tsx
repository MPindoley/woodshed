import type { ReactNode } from 'react'
import { Button } from '../../ui/Button'

/** The plain one-line reading at the head of a view. */
export function Reading({ children }: { children: ReactNode }) {
  return <p className="text-lg">{children}</p>
}

/** A number that opens the attempts behind it: no underline until hovered, so it never reads as a link or tab. */
export function Num({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="px-1.5 font-extrabold tabular-nums whitespace-nowrap phone:whitespace-nowrap"
    >
      {children}
    </Button>
  )
}

/** The engraving hatch as an SVG fill, for `fill={`url(#${id})`}`. */
export function HatchPattern({ id }: { id: string }) {
  return (
    <pattern id={id} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <line x1={0} x2={0} y1={0} y2={5} stroke="var(--color-hatch)" strokeWidth={1} />
    </pattern>
  )
}
