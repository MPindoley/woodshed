import { useMemo } from 'react'
import { STYLES, type StyleId } from '../../audio/styles'
import type { Routine } from '../../practice/routine'
import { parseBars } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import { Disclosure } from '../../ui/Disclosure'
import { Readout } from '../../ui/Verdict'
import { realizeBars, useHarmony } from '../harmony/store'
import { BpmControl } from '../rhythm/parts'
import { SoloDrill, type TakeNote } from './SoloDrill'
import { useSolo } from './store'
import { useLadder } from '../today/useAdaptive'

const MUTE = { drums: false, bass: false, keys: false }

/** The day's chart: a library progression, or the Harmony Lab's own chart while it reads (else the first one). */
function chartOf(name: string, own: { text: string; style: StyleId }) {
  if (name === 'own')
    try {
      parseBars(own.text)
      return own
    } catch {
      // A chart mid-edit on the Harmony page: fall back to the library.
    }
  return PROGRESSIONS.find((x) => x.name === name) ?? PROGRESSIONS[0]
}

/** Today's Solo block: the day's card over its chart in the week's key, with the Gym's position and labels. */
export function TodaySolo({ routine, onTake }: { routine: Routine; onTake: (t: TakeNote) => void }) {
  const s = useSolo()
  const own = useHarmony()
  const p = chartOf(routine.solo.chart, own)
  const key = useMemo(() => ({ tonic: routine.key, mode: 'major' as const }), [routine.key])
  const bars = useMemo(() => realizeBars(parseBars(p.text), key), [p.text, key])
  const style = STYLES[p.style]
  const [bpm, setBpm] = useLadder(`solo-${routine.solo.card}`, style.bpm)
  // Wait for the ladder's tempo: the band starts on mount.
  if (bpm === null) return null
  return (
    <SoloDrill
      title="Solo"
      keyOf={key}
      bars={bars}
      band={{ style, bpm, mute: MUTE }}
      card={routine.solo.card}
      options={s.options}
      position={s.position}
      reference={s.reference}
      onTake={onTake}
      auto
      controls={
        <div className="flex flex-col gap-2">
          <Readout size="md" value={bpm} unit="bpm, from the tempo ladder" />
          <Disclosure label="Adjust tempo">
            <BpmControl bpm={bpm} onChange={setBpm} />
          </Disclosure>
        </div>
      }
    />
  )
}

const VAMP = parseBars('1')

/** Today's Create block: free play over a one-chord vamp in the week's key; each take is saved, nothing graded. */
export function TodayCreate({ routine, onTake }: { routine: Routine; onTake: (t: TakeNote) => void }) {
  const s = useSolo()
  const key = useMemo(() => ({ tonic: routine.key, mode: 'major' as const }), [routine.key])
  const bars = useMemo(() => realizeBars(VAMP, key), [key])
  return (
    <SoloDrill
      title="Create"
      keyOf={key}
      bars={bars}
      band={{ style: STYLES.pop, bpm: STYLES.pop.bpm, mute: MUTE }}
      card="free"
      options={s.options}
      position={s.position}
      reference="key"
      onTake={onTake}
      auto
    />
  )
}
