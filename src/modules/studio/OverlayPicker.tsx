import { Segmented, Select } from '../../ui/Field'
import {
  INTERVAL_OPTIONS,
  INVERSION_NAMES,
  LETTER_OPTIONS,
  QUALITY_OPTIONS,
  SCALE_OPTIONS,
  SET_OPTIONS,
  TRIAD_OPTIONS,
} from '../../ui/options'
import { useNeck } from '../../ui/settings'
import { chart, voicings } from '../../theory/voicings'
import type { Overlay, OverlayKind } from './overlays'

const KINDS: [OverlayKind, string][] = [
  ['scale', 'Scale'],
  ['chord', 'Chord'],
  ['arpeggio', 'Arpeggio'],
  ['triads', 'Triads'],
  ['caged', 'CAGED'],
  ['interval', 'Interval'],
]

/** What to lay over the neck, with the options for that kind. */
export function OverlayPicker(props: {
  label: string
  root: string
  value: Overlay
  onChange: (o: Overlay) => void
  kinds?: OverlayKind[]
}) {
  const { label, root, value: o, onChange, kinds } = props
  const neck = useNeck()
  const set = (patch: Partial<Overlay>) => onChange({ ...o, ...patch })
  const charts =
    o.kind === 'chord'
      ? voicings(root, o.quality, neck)
          .slice(0, 40)
          .map((v) => chart(v, neck.capo))
      : []
  return (
    // A phone's chip rows scroll, so they lend this box no width of their own: it takes the rest of its row.
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3 phone:min-w-[min(20rem,100%)] phone:grow">
      <Segmented
        label={label}
        value={o.kind}
        options={KINDS.filter(([k]) => !kinds || kinds.includes(k))}
        onChange={(kind) => set({ kind })}
      />
      {o.kind === 'scale' && (
        <Select label="Scale" value={o.scale} options={SCALE_OPTIONS} onChange={(scale) => set({ scale })} />
      )}
      {(o.kind === 'chord' || o.kind === 'arpeggio') && (
        <Select
          label="Quality"
          value={o.quality}
          options={QUALITY_OPTIONS}
          onChange={(quality) => set({ quality, voicing: '' })}
        />
      )}
      {o.kind === 'chord' && charts.length > 0 && (
        <Select
          label="Voicing"
          value={charts.includes(o.voicing) ? o.voicing : charts[0]!}
          options={charts}
          onChange={(voicing) => set({ voicing })}
        />
      )}
      {o.kind === 'triads' && (
        <>
          <Segmented
            label="Quality"
            value={o.triad}
            options={TRIAD_OPTIONS}
            onChange={(triad) => set({ triad })}
          />
          <Segmented
            label="Inversion"
            value={o.inversion}
            options={[
              ['all', 'All'],
              ...INVERSION_NAMES.map((n, i) => [i as 0 | 1 | 2, n.replace(' inversion', '')] as const),
            ]}
            onChange={(inversion) => set({ inversion })}
          />
          <Segmented label="Strings" value={o.set} options={SET_OPTIONS} onChange={(s) => set({ set: s })} />
        </>
      )}
      {o.kind === 'caged' && (
        <>
          <Segmented
            label="Chord"
            value={o.caged}
            options={[
              ['major', 'Major'],
              ['minor', 'Minor'],
            ]}
            onChange={(caged) => set({ caged })}
          />
          <Segmented
            label="Shape"
            value={o.letter}
            options={[['all', 'All'], ...LETTER_OPTIONS.map((l) => [l, l] as const)]}
            onChange={(letter) => set({ letter })}
          />
        </>
      )}
      {o.kind === 'interval' && (
        <Select
          label="Interval"
          value={o.interval}
          options={INTERVAL_OPTIONS}
          onChange={(interval) => set({ interval })}
        />
      )}
    </div>
  )
}
