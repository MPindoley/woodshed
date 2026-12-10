import { useEffect, useState } from 'react'
import { Note } from 'tonal'
import { onFrame, startMic, useMic } from '../../audio/mic'
import { pluck } from '../../audio/pluck'
import { midiAt, nearestString, TUNINGS } from '../../theory/fretboard'
import { Panel } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { STRING_NAME } from '../../ui/constants'

/** In tune within this many cents (the SPEC's tuner target). */
const IN_TUNE = 3
const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

export function Tuner() {
  const status = useMic((m) => m.status)
  const inputId = useSettings((s) => s.inputId)
  const tuning = TUNINGS[useSettings((s) => s.tuning)]
  const shown = useSmoothedPitch()
  const string = shown ? nearestString(tuning, shown.midi + shown.cents / 100) : null
  const target = string ? midiAt(tuning, string, 0) : null
  const inTune = shown && Math.abs(shown.cents) <= IN_TUNE
  const verdict = !shown
    ? 'Play one string and let it ring.'
    : inTune
      ? 'In tune'
      : shown.cents < 0
        ? `${Math.abs(shown.cents).toFixed(0)}¢ flat: tune up`
        : `${shown.cents.toFixed(0)}¢ sharp: tune down`

  return (
    <Page title="Tuner">
      {status !== 'on' && (
        <Panel title="Microphone">
          <p className="text-lg text-muted">The tuner listens through the mic or your audio interface.</p>
          <div>
            <button type="button" className={button} onClick={() => startMic(inputId || undefined)}>
              Turn the mic on
            </button>
          </div>
        </Panel>
      )}
      <section
        aria-label="Tuner reading"
        className="flex flex-col items-center gap-4 rounded-xl border border-line bg-panel p-8"
      >
        <p className="text-7xl font-semibold tabular-nums" aria-live="polite">
          {shown ? Note.fromMidiSharps(shown.midi) : '–'}
        </p>
        <Needle cents={shown?.cents ?? null} inTune={!!inTune} />
        <p className={`text-2xl ${inTune ? 'text-accent' : 'text-ink'}`} aria-live="polite">
          {inTune && <span aria-hidden>✓ </span>}
          {verdict}
        </p>
        <p className="min-h-7 text-lg text-muted">
          {string && target !== null && shown
            ? shown.midi === target
              ? `String ${string} (${STRING_NAME[string] ?? ''}, ${Note.fromMidiSharps(target)})`
              : `Nearest string: ${string}, which tunes to ${Note.fromMidiSharps(target)}`
            : ''}
        </p>
      </section>
      <Panel title={`Reference tones: ${tuning.name}`}>
        <div className="flex flex-wrap gap-2">
          {[6, 5, 4, 3, 2, 1].map((s) => (
            <button key={s} type="button" className={button} onClick={() => pluck(midiAt(tuning, s, 0))}>
              {s}: {Note.fromMidiSharps(midiAt(tuning, s, 0))}
            </button>
          ))}
        </div>
      </Panel>
    </Page>
  )
}

/**
 * The heard note and its cents, averaged while the same note holds and kept for 300 ms through a dropout,
 * re-rendering at most once per animation frame.
 */
function useSmoothedPitch() {
  const [shown, setShown] = useState<{ midi: number; cents: number } | null>(null)
  useEffect(() => {
    let s: { midi: number; cents: number } | null = null
    let heard = -Infinity
    let raf = 0
    const off = onFrame((f) => {
      const p = f.pitch && f.pitch.clarity >= 0.9 ? f.pitch : null
      if (p) {
        heard = f.t
        s = s && s.midi === p.midi ? { midi: p.midi, cents: s.cents + 0.3 * (p.cents - s.cents) } : p
      } else if (f.t - heard > 0.3) s = null
      raf ||= requestAnimationFrame(() => {
        raf = 0
        setShown(s && { midi: s.midi, cents: s.cents })
      })
    })
    return () => {
      off()
      cancelAnimationFrame(raf)
    }
  }, [])
  return shown
}

/** −50 to +50 cents; the band in the middle is in tune. */
function Needle({ cents, inTune }: { cents: number | null; inTune: boolean }) {
  const x = cents === null ? 50 : 50 + Math.max(-50, Math.min(50, cents))
  return (
    <svg viewBox="0 0 100 20" className="h-16 w-full max-w-2xl" aria-hidden>
      <rect x={50 - IN_TUNE} y={2} width={2 * IN_TUNE} height={16} className="fill-line" />
      {[0, 25, 75, 100].map((t) => (
        <line key={t} x1={t} x2={t} y1={6} y2={14} className="stroke-muted" strokeWidth={0.4} />
      ))}
      <line x1={50} x2={50} y1={0} y2={20} className="stroke-muted" strokeWidth={0.4} />
      {cents !== null && (
        <rect
          x={x - 0.8}
          y={0}
          width={1.6}
          height={20}
          rx={0.8}
          className={inTune ? 'fill-accent' : 'fill-ink'}
        />
      )}
    </svg>
  )
}
