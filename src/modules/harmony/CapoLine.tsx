import { capoOptions, shapeKey } from '../../theory/capo'
import { parseBars } from '../../theory/numbers'
import type { Key } from '../../theory/types'
import { useSettings } from '../../ui/settings'
import { realizeBars } from './store'

/** With a capo on: the shapes you play. Also the capo spots that turn the key into open shapes. */
export function CapoLine({ keyOf, text, from }: { keyOf: Key; text: string; from: (k: Key) => Key }) {
  const capo = useSettings((s) => s.capo)
  const set = useSettings((s) => s.set)
  const shape: Key = { tonic: shapeKey(keyOf.tonic, capo, keyOf.mode), mode: keyOf.mode }
  let shapes = ''
  try {
    shapes = [
      ...new Set(
        realizeBars(parseBars(text), from(shape))
          .flat()
          .map((c) => c.symbol),
      ),
    ].join(' ')
  } catch {
    // The chart line already shows the parse error.
  }
  const name = (k: Key) => `${k.tonic}${k.mode === 'minor' ? 'm' : ''}`
  return (
    <div className="flex flex-col gap-2">
      {capo > 0 && (
        <p className="text-lg">
          Capo {capo}: play {name(shape)} shapes{shapes && ` (${shapes})`}
        </p>
      )}
      <div role="group" aria-label="Capo" className="flex flex-wrap items-center gap-2 text-base">
        <span className="text-muted">Open shapes:</span>
        {capoOptions(keyOf.tonic, keyOf.mode).map((o) => (
          <button
            key={o.capo}
            type="button"
            aria-pressed={o.capo === capo}
            onClick={() => set({ capo: o.capo })}
            className={`rounded-md border px-3 py-1 ${o.capo === capo ? 'border-accent bg-accent text-bg' : 'border-line hover:border-muted'}`}
          >
            {o.capo ? `Capo ${o.capo}` : 'No capo'} · {o.shapes}
            {keyOf.mode === 'minor' ? 'm' : ''} shapes
          </button>
        ))}
        {capo > 0 && !capoOptions(keyOf.tonic, keyOf.mode).some((o) => o.capo === capo) && (
          <button
            type="button"
            onClick={() => set({ capo: 0 })}
            className="rounded-md border border-line px-3 py-1"
          >
            No capo
          </button>
        )}
      </div>
    </div>
  )
}
