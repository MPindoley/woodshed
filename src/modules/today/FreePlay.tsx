import { useMemo } from 'react'
import { useMic } from '../../audio/mic'
import { STYLES } from '../../audio/styles'
import { parseBars } from '../../theory/numbers'
import { Button } from '../../ui/Button'
import { NotSaving } from '../../ui/NotSaving'
import { Controls } from '../../ui/Page'
import { BandControls } from '../harmony/BandControls'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { SoloDrill } from '../solo/SoloDrill'
import { useSolo } from '../solo/store'

/** The weekly free-play day: the Gym's band and the recorder, no scoring. Takes are saved only with the mic on. */
export function FreePlay({ onRoutine }: { onRoutine: () => void }) {
  const h = useHarmony()
  const s = useSolo()
  const micOn = useMic((m) => m.status === 'on')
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
      startsMic
      header={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line pb-4">
          <NotSaving />
          <p className="text-lg">
            <span className="font-extrabold">Free-play day.</span> Play whatever you like over the band.{' '}
            {micOn
              ? 'Takes are saved; nothing is scored.'
              : 'Nothing is scored. With the mic on, takes are saved.'}
          </p>
          <Button onClick={onRoutine}>Run the routine anyway</Button>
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
