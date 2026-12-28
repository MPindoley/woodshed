import { Disclosure } from '../../ui/Disclosure'
import { Readout } from '../../ui/Verdict'
import { BpmControl } from '../rhythm/parts'

/** A tempo on the ladder, and the way to set it by hand. */
export function Tempo({ bpm, onChange }: { bpm: number; onChange: (bpm: number) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Readout size="md" value={bpm} unit="bpm, from the tempo ladder" />
      <Disclosure label="Adjust tempo">
        <BpmControl bpm={bpm} onChange={onChange} />
      </Disclosure>
    </div>
  )
}
