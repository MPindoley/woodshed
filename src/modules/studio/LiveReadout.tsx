import { useEffect } from 'react'
import { Note } from 'tonal'
import { spelledWithOctave } from '../../audio/check'
import { useHeldPitch, useMic } from '../../audio/mic'
import type { FretNote } from '../../theory/types'
import { Meter } from '../../ui/Meter'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'

/**
 * Live mode readout, pinned above the neck: the heard note as the overlay spells it (big), its degree, and its cents
 * on a small meter. Reports the heard MIDI note up only when it changes, so the neck re-renders per note, not per
 * frame.
 */
export function LiveReadout(props: {
  notes: FretNote[]
  text: string
  onMidi: (midi: number | null) => void
}) {
  const { notes, text, onMidi } = props
  const status = useMic((m) => m.status)
  const p = useHeldPitch()
  const midi = p?.midi ?? null
  useEffect(() => onMidi(midi), [midi, onMidi])

  if (status !== 'on')
    return (
      <div className="phone:px-4">
        <MicOff>Live mode rings every place the note you play sounds.</MicOff>
      </div>
    )
  const match = p && notes.find((n) => n.midi === p.midi)
  return (
    <div className="flex items-center gap-5 pb-2 phone:px-4 phone:pt-2">
      <div
        className="w-28 shrink-0 short:flex short:w-auto short:items-baseline short:gap-3"
        aria-live="polite"
      >
        <p className="text-4xl leading-none font-extrabold short:text-2xl">
          {!p ? '–' : music(match ? spelledWithOctave(match.note, match.midi) : Note.fromMidiSharps(p.midi))}
        </p>
        <p className="mt-1.5 text-sm text-muted short:mt-0">
          {!p ? 'Play a note' : match ? `the ${music(match.degree)}` : `not in ${music(text)}`}
          {/* A short landscape screen has no room for the meter: the cents go here instead. */}
          {p && (
            <span className="hidden short:inline">
              {' '}
              · {`${p.cents > 0 ? '+' : ''}${Math.round(p.cents)}¢`}
            </span>
          )}
        </p>
      </div>
      <div className="min-w-0 flex-1 short:hidden md:max-w-md">
        <Meter
          value={p ? p.cents : null}
          range={50}
          zone={20}
          unit="¢"
          label="Cents"
          words={['flat', 'in tune', 'sharp']}
        />
      </div>
    </div>
  )
}
