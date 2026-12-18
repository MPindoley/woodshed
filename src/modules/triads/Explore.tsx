import { useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { QUALITIES } from '../../theory/chords'
import { triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import { Chip } from '../../ui/Button'
import { ROOTS, type Root } from '../../ui/constants'
import { Panel, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { INVERSION_NAMES, SET_OPTIONS, TRIAD_OPTIONS } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { ChordBox } from '../chord-lab/ChordBox'
import { CaptionedNeck } from '../chord-lab/parts'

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
  const which = inversion === 'all' ? 'every inversion' : INVERSION_NAMES[inversion].toLowerCase()
  const name = `${root} ${QUALITIES[quality].name}`

  return (
    <Page
      title="Triad Trainer"
      board={
        <CaptionedNeck notes={shapes.flatMap((s) => s.notes)} label={`${name} · strings ${set} · ${which}`} />
      }
    >
      {header}
      <section aria-label="Triad shapes" className="flex flex-col gap-4">
        <div>
          <h2 className="text-display font-extrabold">{music(name)}</h2>
          <p className="mt-2 text-xl">
            Strings {set} · {which}
          </p>
        </div>
        <p className="text-base text-muted">
          The inversion is named by the lowest note. Choose a shape to hear it.
        </p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2">
          {shapes.map(({ inv, notes }) => (
            <li key={notes.map((n) => n.fret).join()}>
              <Chip
                onClick={() => playNotes(notes.map((n) => n.midi))}
                aria-label={`${INVERSION_NAMES[inv]}, frets ${notes.map((n) => n.fret - neck.capo).join(' ')}`}
                className="size-full gap-1 py-2.5"
              >
                <ChordBox notes={notes} strings={neck.tuning.strings.length} capo={neck.capo} />
                {/* An en space between frets, so 10 9 8 never reads as 1 0 9 8. */}
                <span className="text-lg font-extrabold">
                  {notes.map((n) => n.fret - neck.capo).join('\u2002')}
                </span>
                <span className="text-center text-sm leading-tight font-normal text-muted">
                  {INVERSION_NAMES[inv]} · bass {music(notes[0]!.note)}
                </span>
              </Chip>
            </li>
          ))}
        </ul>
      </section>
      <Panel title="Triad and strings">
        <Controls>
          <Select
            label="Root"
            value={root}
            options={ROOTS.map((r) => [r, music(r)] as const)}
            onChange={setRoot}
          />
          <Select label="Quality" value={quality} options={TRIAD_OPTIONS} onChange={setQuality} />
          <Select
            label="Inversion"
            value={inversion}
            options={[['all', 'All'], ...INVERSION_NAMES.map((n, i) => [i as Inversion, n] as const)]}
            onChange={setInversion}
          />
          <Select label="Strings" value={set} options={SET_OPTIONS} onChange={setSet} />
        </Controls>
      </Panel>
    </Page>
  )
}
