import { useMemo } from 'react'
import { Link } from 'react-router'
import { STYLES } from '../../audio/styles'
import { CARDS, type CardOptions } from '../../practice/cards'
import { parseBars } from '../../theory/numbers'
import { Segmented, Select } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { BandControls } from '../harmony/BandControls'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { positionsFor } from './lane'
import { SoloDrill } from './SoloDrill'
import { useSolo } from './store'

const THREE: CardOptions['degrees'][] = [
  ['1', '2', '3'],
  ['1', 'b3', '4'],
  ['5', '6', '1'],
  ['3', '5', '6'],
]

/** The Soloing Gym: solo over the Harmony Lab's band with one constraint card at a time. */
export function Solo() {
  const h = useHarmony()
  const s = useSolo()
  const neck = useNeck()
  const key = useMemo(() => asKey(h.key), [h.key])
  const bars = useMemo(() => {
    try {
      return realizeBars(parseBars(h.text), numberedFrom(key, h.numbering))
    } catch {
      return []
    }
  }, [h.text, key, h.numbering])
  const positions = positionsFor(key, bars, neck)
  const o = s.options
  const setOption = (patch: Partial<CardOptions>) => s.set({ options: { ...o, ...patch } })

  return (
    <SoloDrill
      title="Soloing Gym"
      keyOf={key}
      bars={bars}
      band={{ style: STYLES[h.style], bpm: h.bpm, mute: h.mute }}
      card={s.card}
      options={o}
      position={s.position}
      reference={s.reference}
      header={
        <Segmented
          label="Card"
          value={s.card}
          options={CARDS.map((c) => [c.id, c.title] as const)}
          onChange={(card) => s.set({ card })}
        />
      }
      controls={
        <>
          <Controls>
            {s.card === 'three' && (
              <Select
                label="Notes"
                value={o.degrees.join(' ')}
                options={THREE.map((d) => d.join(' '))}
                onChange={(v) => setOption({ degrees: THREE.find((d) => d.join(' ') === v)! })}
              />
            )}
            {s.card === 'string' && (
              <Select
                label="String"
                value={o.string}
                options={[1, 2, 3, 4, 5, 6].map((n) => [n, `String ${n}`] as const)}
                onChange={(string) => setOption({ string })}
              />
            )}
            {s.card === 'rhythm' && (
              <Select
                label="Note"
                value={o.degree}
                options={['1', 'b3', '3', '4', '5', 'b7']}
                onChange={(degree) => setOption({ degree })}
              />
            )}
            {s.card === 'enclose' && (
              <Segmented
                label="Target"
                value={o.target}
                options={[
                  ['3', '3rd'],
                  ['1', 'Root'],
                ]}
                onChange={(target) => setOption({ target })}
              />
            )}
            <Select
              label="Position"
              value={Math.min(s.position, positions.length - 1)}
              options={positions.map((p, i) => [i, p.name] as const)}
              onChange={(position) => s.set({ position })}
            />
            <Segmented
              label="Label notes from"
              value={s.reference}
              options={[
                ['chord', 'Chord root'],
                ['key', 'Key tonic'],
              ]}
              onChange={(reference) => s.set({ reference })}
            />
          </Controls>
          <Controls>
            <BandControls />
          </Controls>
          <p className="text-base text-muted">
            Chart: <span className="font-mono text-ink">{h.text}</span> ·{' '}
            <Link to="/harmony" className="text-accent underline">
              Edit it in the Harmony Lab
            </Link>
          </p>
        </>
      }
    />
  )
}
