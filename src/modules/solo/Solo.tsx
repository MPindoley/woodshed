import { useMemo } from 'react'
import { Link } from 'react-router'
import { STYLES } from '../../audio/styles'
import { cardOptions, CARDS, type CardOptions } from '../../practice/cards'
import { parseBars } from '../../theory/numbers'
import { Chip } from '../../ui/Button'
import { Panel, Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { ChartLabel } from '../../ui/NumberLabel'
import { Controls } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { BandButton } from '../harmony/BandControls'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { countsFromKey, positionsFor } from './lane'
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
  const o = cardOptions(s.options, key, bars.flat())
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
      controls={
        <>
          <Panel title="Card">
            <div
              role="group"
              aria-label="Card"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-5"
            >
              {CARDS.map((c) => (
                <Chip
                  key={c.id}
                  state={c.id === s.card ? 'selected' : 'idle'}
                  aria-pressed={c.id === s.card}
                  onClick={() => s.set({ card: c.id })}
                  className="min-h-14 w-full text-center text-base leading-tight"
                >
                  {c.title}
                </Chip>
              ))}
            </div>
            {['three', 'string', 'rhythm', 'enclose'].includes(s.card) && (
              <Controls>
                {s.card === 'three' && (
                  <Select
                    label="Notes"
                    value={o.degrees.join(' ')}
                    options={THREE.map((d) => [d.join(' '), music(d.join(' '))] as const)}
                    onChange={(v) =>
                      setOption({ degrees: THREE.find((d) => d.join(' ') === v)!, picked: true })
                    }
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
                    options={['1', 'b3', '3', '4', '5', 'b7'].map((d) => [d, music(d)] as const)}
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
              </Controls>
            )}
          </Panel>
          <Panel title="Band and neck">
            <div className="flex flex-col items-start gap-2">
              <BandButton />
              <p className="text-base text-muted">
                Chart{' '}
                <b className="font-extrabold text-ink">
                  <ChartLabel text={h.text} />
                </b>{' '}
                ·{' '}
                <Link
                  to="/harmony"
                  className="inline-flex min-h-11 items-center font-semibold text-ink underline"
                >
                  Edit it in the Harmony Lab
                </Link>
              </p>
            </div>
            <Controls>
              {positions.length > 1 && (
                <Select
                  label="Position"
                  value={Math.min(s.position, positions.length - 1)}
                  options={positions.map((p, i) => [i, p.name] as const)}
                  onChange={(position) => s.set({ position })}
                />
              )}
              {!countsFromKey(s.card) && (
                <Segmented
                  label="Label notes from"
                  value={s.reference}
                  options={[
                    ['chord', 'Chord root'],
                    ['key', 'Key tonic'],
                  ]}
                  onChange={(reference) => s.set({ reference })}
                />
              )}
            </Controls>
            {positions.length === 1 && (
              <p className="text-base text-muted">
                Positions assume standard tuning, so only the whole neck is shown.
              </p>
            )}
          </Panel>
        </>
      }
    />
  )
}
