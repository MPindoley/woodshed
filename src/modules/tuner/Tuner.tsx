import { useState } from 'react'
import { Note } from 'tonal'
import { useHeldPitch } from '../../audio/mic'
import { pluck } from '../../audio/pluck'
import { median } from '../../audio/timing'
import { midiAt, nearestString, TUNINGS } from '../../theory/fretboard'
import { Chip } from '../../ui/Button'
import { Panel } from '../../ui/Field'
import { Meter } from '../../ui/Meter'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { Verdict } from '../../ui/Verdict'

/** In tune within this many cents (the SPEC's tuner target). */
const IN_TUNE = 3
/** Readings of the same note the needle takes the median of, so it doesn't twitch. */
const STEADY = 5

/** The held pitch, its cents median-smoothed over the last few readings of the same note. */
function useSteadyPitch() {
  const shown = useHeldPitch()
  const [seen, setSeen] = useState({ shown, recent: [] as number[] })
  if (seen.shown !== shown) {
    const keep = shown && seen.shown?.midi === shown.midi ? seen.recent : []
    setSeen({ shown, recent: shown ? [...keep, shown.cents].slice(-STEADY) : [] })
  }
  return shown && { midi: shown.midi, cents: seen.recent.length ? median(seen.recent) : shown.cents }
}

/** A note name in parts: letter and accidental (with real ♭ ♯), and the octave. */
function parts(note: string) {
  const n = Note.get(note)
  return { name: music(n.pc), oct: n.oct }
}

export function Tuner() {
  const tuning = TUNINGS[useSettings((s) => s.tuning)]
  const shown = useSteadyPitch()
  // Open strings are spelled as the tuning spells them (E♭ in half step down); other notes with sharps.
  const open = (s: number) => tuning.strings[tuning.strings.length - s]!
  const string = shown ? nearestString(tuning, shown.midi + shown.cents / 100) : null
  const onString = !!shown && !!string && shown.midi === midiAt(tuning, string, 0)
  const inTune = !!shown && Math.abs(shown.cents) <= IN_TUNE
  const note = shown && parts(onString ? open(string!) : Note.fromMidiSharps(shown.midi))
  const strings = Array.from({ length: tuning.strings.length }, (_, i) => tuning.strings.length - i)
  const where = string
    ? onString
      ? `string ${string}`
      : `nearest string ${string}, which tunes to ${music(open(string))}`
    : undefined

  return (
    <Page title="Tuner">
      <MicOff>The tuner listens through the mic or your audio interface.</MicOff>
      <section aria-label="Tuner reading" className="flex flex-col items-center gap-6 py-2">
        <p
          aria-label={note ? `Heard ${note.name}${note.oct}` : 'Nothing heard'}
          className="flex min-h-[8rem] items-start font-extrabold md:min-h-[11rem] short:min-h-[5rem]"
        >
          {note ? (
            <>
              <span className="text-[8rem] leading-none tracking-tight md:text-[11rem] short:text-[5rem]">
                {note.name}
              </span>
              <span className="mt-3 text-3xl text-muted short:mt-1 short:text-2xl">{note.oct}</span>
            </>
          ) : (
            // Nothing heard: a plain dash in the note's own slot.
            <span className="self-center text-display">—</span>
          )}
        </p>
        <div className="w-full max-w-3xl">
          <Meter
            value={shown?.cents ?? null}
            range={50}
            zone={IN_TUNE}
            unit="¢"
            label="Cents from the note"
            words={['flat', 'in tune', 'sharp']}
            size="lg"
          />
        </div>
        <div className="flex min-h-8 justify-center">
          {!shown ? (
            <p role="status" className="text-lg text-muted">
              Play one string and let it ring.
            </p>
          ) : inTune ? (
            <Verdict kind="pass" title="In tune" detail={where} size="lg" />
          ) : (
            <Verdict kind="info" title={shown.cents < 0 ? 'Tune up' : 'Tune down'} detail={where} size="lg" />
          )}
        </div>
      </section>
      <Panel title={`Strings: ${tuning.name}`}>
        <p className="-mt-2 text-base text-muted">Tap a string to hear its note.</p>
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${strings.length}, minmax(0, 6rem))` }}
        >
          {strings.map((s) => {
            const p = parts(open(s))
            return (
              <Chip
                key={s}
                state={s === string ? 'current' : 'idle'}
                className="h-18"
                aria-label={`String ${s}, ${p.name}${p.oct}: hear it`}
                onClick={() => pluck(midiAt(tuning, s, 0))}
              >
                <span className="text-2xl font-extrabold">
                  {p.name}
                  <span className="text-sm text-muted">{p.oct}</span>
                </span>
                <span className="text-sm font-normal text-muted">{s}</span>
              </Chip>
            )
          })}
        </div>
      </Panel>
    </Page>
  )
}
