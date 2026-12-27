import { capoOptions, shapeKey } from '../../theory/capo'
import { parseBars } from '../../theory/numbers'
import type { Key } from '../../theory/types'
import { Chip } from '../../ui/Button'
import { music } from '../../ui/music'
import { useSettings } from '../../ui/settings'
import { realizeBars } from './store'

/** With a capo on: the shapes you play, and the capo spots that turn the key into open shapes (standard tuning only). */
export function CapoLine({ keyOf, text, from }: { keyOf: Key; text: string; from: (k: Key) => Key }) {
  const capo = useSettings((s) => s.capo)
  const set = useSettings((s) => s.set)
  const standard = useSettings((s) => s.tuning === 'standard')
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
  const options = capoOptions(keyOf.tonic, keyOf.mode)
  if (!standard) return null
  return (
    <div className="flex flex-col gap-3">
      {capo > 0 && (
        <p className="text-lg">
          <b className="font-extrabold">Capo {capo}:</b> play {music(name(shape))} shapes
          {shapes && ` (${music(shapes)})`}
        </p>
      )}
      <div role="group" aria-label="Capo" className="flex flex-wrap items-center gap-1.5 text-base">
        <span className="mr-1 text-muted">Open shapes</span>
        {options.map((o) => (
          <Chip
            key={o.capo}
            state={o.capo === capo ? 'selected' : 'idle'}
            aria-pressed={o.capo === capo}
            onClick={() => set({ capo: o.capo })}
          >
            {o.capo ? `Capo ${o.capo}` : 'No capo'} · {music(o.shapes)}
            {keyOf.mode === 'minor' ? 'm' : ''} shapes
          </Chip>
        ))}
        {capo > 0 && !options.some((o) => o.capo === capo) && (
          <Chip onClick={() => set({ capo: 0 })}>No capo</Chip>
        )}
      </div>
    </div>
  )
}
