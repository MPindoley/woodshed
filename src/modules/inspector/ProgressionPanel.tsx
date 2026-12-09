import { useState } from 'react'
import { chord } from '../../theory/chords'
import { parseNashville, parseRoman, realize, type RealizedChord } from '../../theory/numbers'
import { MAJOR_KEYS } from '../../theory/scales'
import { FUNCTION_STYLE } from '../../ui/interval-colors'
import { DegreeChip } from './DegreeChip'
import { Panel, Select } from './Field'

type System = 'nashville' | 'roman'

function read(text: string, key: string, system: System): RealizedChord[] | string {
  try {
    return realize((system === 'nashville' ? parseNashville : parseRoman)(text), key)
  } catch (e) {
    return (e as Error).message
  }
}

export function ProgressionPanel() {
  const [text, setText] = useState('1 5 6- 4')
  const [key, setKey] = useState<(typeof MAJOR_KEYS)[number]>('G')
  const [system, setSystem] = useState<System>('nashville')
  const result = read(text, key, system)

  return (
    <Panel title="Progression">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm text-muted">
          Chords
          <input
            className="rounded-md border border-line bg-bg px-2 py-1.5 font-mono text-lg text-ink"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Select label="Key" value={key} options={MAJOR_KEYS} onChange={setKey} />
        <Select
          label="Written as"
          value={system}
          options={[
            ['nashville', 'Numbers'],
            ['roman', 'Roman'],
          ]}
          onChange={setSystem}
        />
      </div>
      {typeof result === 'string' ? (
        <p role="alert" className="text-int-root">
          {result}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {result.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3">
              <span className="w-16 font-mono text-muted">{system === 'nashville' ? c.number : c.roman}</span>
              <span className="w-20 text-xl font-semibold">{c.symbol}</span>
              <span
                title={c.func}
                className="rounded px-1.5 text-sm text-ink"
                style={{ background: FUNCTION_STYLE[c.func].color }}
              >
                {FUNCTION_STYLE[c.func].short}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {chord(c.root, c.quality).notes.map((n) => (
                  <DegreeChip key={n.degree} degree={n.degree} note={n.note} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
