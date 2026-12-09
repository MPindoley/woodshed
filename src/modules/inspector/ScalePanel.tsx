import { useState } from 'react'
import { pentatonicBoxes, scalePositions, threeNps } from '../../theory/caged'
import { SCALES, chordsInScale, scale, type ScaleId } from '../../theory/scales'
import type { FretNote } from '../../theory/types'
import { DegreeChip } from './DegreeChip'
import { ROOTS, STRING_NAME, type Root } from './constants'
import { Panel, Select } from './Field'

/** Frets per string, low E first: "E 5-8  A 5-7  …". */
const layout = (notes: FretNote[]) =>
  [6, 5, 4, 3, 2, 1]
    .map(
      (s) =>
        `${STRING_NAME[s]} ${notes
          .filter((n) => n.string === s)
          .map((n) => n.fret)
          .join('-')}`,
    )
    .join('   ')

function shapesFor(root: string, id: ScaleId): [string, FretNote[]][] {
  const pent = id === 'minor-pentatonic' ? 'minor' : id === 'major-pentatonic' ? 'major' : null
  if (pent) return pentatonicBoxes(root, pent).map((b) => [`Box ${b.number} (${b.letter} shape)`, b.notes])
  if (SCALES[id].formula.length !== 7) return []
  return [
    ...scalePositions(root, id).map((p): [string, FretNote[]] => [`${p.letter} shape`, p.notes]),
    ...threeNps(root, id).map((p): [string, FretNote[]] => [`3NPS ${p.number}`, p.notes]),
  ]
}

export function ScalePanel() {
  const [root, setRoot] = useState<Root>('A')
  const [id, setId] = useState<ScaleId>('minor-pentatonic')
  const ids = Object.keys(SCALES) as ScaleId[]

  return (
    <Panel title="Scales and positions">
      <div className="flex flex-wrap gap-3">
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <Select
          label="Scale"
          value={id}
          options={ids.map((s) => [s, SCALES[s].name] as [ScaleId, string])}
          onChange={setId}
        />
      </div>
      <p className="flex flex-wrap gap-2">
        {scale(root, id).map((n) => (
          <DegreeChip key={n.degree} degree={n.degree} note={n.note} />
        ))}
      </p>
      <p className="text-muted">
        Triads inside:{' '}
        <span className="font-mono text-ink">
          {chordsInScale(root, id)
            .map((c) => `${c.number} (${c.symbol})`)
            .join('  ')}
        </span>
      </p>
      <ul className="flex flex-col gap-1.5 font-mono">
        {shapesFor(root, id).map(([name, notes], i) => (
          <li key={i} className="flex flex-wrap gap-3">
            <span className="w-40 whitespace-nowrap text-muted">{name}</span>
            <span>{layout(notes)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
