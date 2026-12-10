import { useEffect } from 'react'
import { Note } from 'tonal'
import { spelledWithOctave } from '../../audio/check'
import { startMic, useHeldPitch, useMic } from '../../audio/mic'
import type { FretNote } from '../../theory/types'
import { useSettings } from '../../ui/settings'

/**
 * Live mode readout: the heard note as the overlay spells it, its degree and cents. Reports the heard MIDI note
 * up only when it changes, so the neck re-renders per note, not per frame.
 */
export function LiveReadout(props: {
  notes: FretNote[]
  text: string
  onMidi: (midi: number | null) => void
}) {
  const { notes, text, onMidi } = props
  const status = useMic((m) => m.status)
  const inputId = useSettings((s) => s.inputId)
  const p = useHeldPitch()
  const midi = p?.midi ?? null
  useEffect(() => onMidi(midi), [midi, onMidi])

  if (status !== 'on')
    return (
      <div>
        <button
          type="button"
          className="rounded-md border border-line px-4 py-2 text-base hover:border-muted"
          onClick={() => startMic(inputId || undefined)}
        >
          Turn the mic on
        </button>
      </div>
    )
  if (!p) return <p className="text-lg text-muted">Play a note: every place it sounds lights up.</p>
  const match = notes.find((n) => n.midi === p.midi)
  const cents = Math.round(p.cents)
  return (
    <p className="text-2xl tabular-nums">
      <span aria-live="polite">
        {match
          ? `${spelledWithOctave(match.note, match.midi)} · ${match.degree}`
          : `${Note.fromMidiSharps(p.midi)} · not in ${text}`}
      </span>
      <span className="text-muted">
        {' '}
        · {cents > 0 ? '+' : ''}
        {cents}¢
      </span>
    </p>
  )
}
