import { ChordPanel } from './ChordPanel'
import { ProgressionPanel } from './ProgressionPanel'
import { ScalePanel } from './ScalePanel'
import { TriadPanel } from './TriadPanel'

/** Phase 0 theory inspector: plain readouts to check the engine against a guitar. Phase 1 replaces it. */
export function Inspector() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-3xl font-semibold">Woodshed</h1>
        <p className="text-muted">
          Theory inspector (Phase 0). Frets read low E first; string 1 is high e. Colors by interval: ■ root,
          ● 3rd 5th 7th, ◆ 9th 11th 13th, ○ altered.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <ProgressionPanel />
        <TriadPanel />
        <ChordPanel />
        <ScalePanel />
      </div>
    </main>
  )
}
