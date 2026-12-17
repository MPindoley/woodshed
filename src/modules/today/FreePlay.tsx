import { useMemo } from 'react'
import { STYLES } from '../../audio/styles'
import { parseBars } from '../../theory/numbers'
import { Controls } from '../../ui/Page'
import { BandControls } from '../harmony/BandControls'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { SoloDrill } from '../solo/SoloDrill'
import { useSolo } from '../solo/store'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

/** The weekly free-play day: the Gym's band and the recorder, no scoring. */
export function FreePlay({ onRoutine }: { onRoutine: () => void }) {
  const h = useHarmony()
  const s = useSolo()
  const key = useMemo(() => asKey(h.key), [h.key])
  const bars = useMemo(() => {
    try {
      return realizeBars(parseBars(h.text), numberedFrom(key, h.numbering))
    } catch {
      return []
    }
  }, [h.text, key, h.numbering])
  return (
    <SoloDrill
      title="Today: free play"
      keyOf={key}
      bars={bars}
      band={{ style: STYLES[h.style], bpm: h.bpm, mute: h.mute }}
      card="free"
      options={s.options}
      position={s.position}
      reference={s.reference}
      header={
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-lg">
            Free-play day: play whatever you like over the band. Takes are saved; nothing is scored.
          </p>
          <button type="button" className={button} onClick={onRoutine}>
            Run the routine anyway
          </button>
        </div>
      }
      controls={
        <Controls>
          <BandControls />
        </Controls>
      }
    />
  )
}
