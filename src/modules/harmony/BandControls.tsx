import type { Mix } from '../../audio/player'
import { STYLES, type StyleId } from '../../audio/styles'
import { formatBars, parseBars, renumber } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import { Select, Toggle } from '../../ui/Field'
import { BpmControl } from '../rhythm/parts'
import { KEY_OPTIONS, asKey, numberedFrom, useHarmony } from './store'

const STYLE_OPTIONS = (Object.keys(STYLES) as StyleId[]).map((id) => [id, STYLES[id].name] as const)
const MIXES: [Mix, string][] = [
  ['drums', 'Drums'],
  ['bass', 'Bass'],
  ['keys', 'Keys'],
]

/** Key, style, progression library, tempo and band parts: the Harmony Lab settings, shared with the Soloing Gym. */
export function BandControls() {
  const h = useHarmony()
  const key = asKey(h.key)
  // Library charts are written from the relative major; renumber them when a minor key counts from its own tonic.
  const loadChart = (text: string) =>
    key.mode === 'minor' && h.numbering === 'tonic'
      ? formatBars(renumber(parseBars(text), numberedFrom(key, 'relative').tonic, key.tonic))
      : text
  return (
    <>
      <Select label="Key" value={h.key} options={KEY_OPTIONS} onChange={(k) => h.set({ key: k })} />
      <Select
        label="Style"
        value={h.style}
        options={STYLE_OPTIONS}
        onChange={(style) => h.set({ style, bpm: STYLES[style].bpm })}
      />
      <Select
        label="Progression library"
        value=""
        options={[['', 'Pick one…'], ...PROGRESSIONS.map((p, i) => [String(i), p.name] as const)]}
        onChange={(i) => {
          const p = PROGRESSIONS[Number(i)]!
          h.set({ text: loadChart(p.text), style: p.style, bpm: STYLES[p.style].bpm })
        }}
      />
      <BpmControl bpm={h.bpm} onChange={(bpm) => h.set({ bpm })} />
      <div role="group" aria-label="Band" className="flex flex-col gap-2">
        {MIXES.map(([m, name]) => (
          <Toggle
            key={m}
            label={name}
            checked={!h.mute[m]}
            onChange={(on) => h.set({ mute: { ...h.mute, [m]: !on } })}
          />
        ))}
      </div>
    </>
  )
}
