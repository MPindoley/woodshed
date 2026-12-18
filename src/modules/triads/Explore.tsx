import { useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { QUALITIES } from '../../theory/chords'
import { triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import { stringFrets } from '../../theory/voicings'
import { ROOTS, type Root } from '../../ui/constants'
import { Select } from '../../ui/Field'
import { INVERSION_NAMES, SET_OPTIONS, TRIAD_OPTIONS } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'

/** Every place a triad sits on one string set. */
export function Explore({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const [root, setRoot] = useState<Root>('C')
  const [quality, setQuality] = useState<TriadQuality>('maj')
  const [inversion, setInversion] = useState<Inversion | 'all'>('all')
  const [set, setSet] = useState<StringSet>('4-3-2')
  const shapes = (inversion === 'all' ? ([0, 1, 2] as const) : [inversion])
    .flatMap((inv) => triads(root, quality, inv, set, neck).map((notes) => ({ inv, notes })))
    .sort((a, b) => a.notes[0]!.fret - b.notes[0]!.fret)
  const name = `${root} ${QUALITIES[quality].name} triads on strings ${set}`

  return (
    <Page title="Triad Trainer" board={<Fretboard notes={shapes.flatMap((s) => s.notes)} label={name} />}>
      {header}
      <Controls>
        <Select label="Root" value={root} options={ROOTS} onChange={setRoot} />
        <Select label="Quality" value={quality} options={TRIAD_OPTIONS} onChange={setQuality} />
        <Select
          label="Inversion"
          value={inversion}
          options={[['all', 'All'], ...INVERSION_NAMES.map((n, i) => [i as Inversion, n] as const)]}
          onChange={setInversion}
        />
        <Select label="Strings" value={set} options={SET_OPTIONS} onChange={setSet} />
      </Controls>
      <p className="text-lg">{name}. The inversion is named by the lowest note.</p>
      <ul className="flex flex-wrap gap-2">
        {shapes.map(({ inv, notes }) => (
          <li key={notes.map((n) => n.fret).join()}>
            <button
              type="button"
              onClick={() => playNotes(notes.map((n) => n.midi))}
              className="flex flex-col items-start rounded-md border border-line px-3 py-2 hover:border-muted"
            >
              <span className="font-mono text-lg">{stringFrets([notes], neck.capo)}</span>
              <span className="text-sm text-muted">
                {INVERSION_NAMES[inv]} · bass {notes[0]!.note}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Page>
  )
}
