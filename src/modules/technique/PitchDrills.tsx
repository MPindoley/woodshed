import { useEffect, useRef, useState } from 'react'
import { bendResult, type BendResult } from '../../audio/dsp/bend'
import type { PitchPoint } from '../../audio/dsp/track'
import { onTarget, vibrato, vibratoTarget } from '../../audio/dsp/vibrato'
import { usePitchTrack } from '../../audio/usePitchTrack'
import { Segmented } from '../../ui/Field'
import { music } from '../../ui/music'
import { useNeck, useSettings } from '../../ui/settings'
import { Verdict } from '../../ui/Verdict'
import { BendMeter } from './BendMeter'
import { playGlide, playVibrato } from './demo'
import { BENDS, bendNotes, pickSince, slideNotes, vibratoNote } from './drills'
import { Frame, type DrillProps } from './Frame'
import { useGrade } from './useGrade'
import { VibratoPlot } from './VibratoPlot'

/** A pick counts once it holds a clear pitch this many hops (about 50 ms). */
const MIN_HOPS = 5

/** A pick long enough to read, begun in this try. */
const counts = (track: PitchPoint[], since: number) => track.length >= MIN_HOPS && pickSince(track, since)

/** The last pick heard, kept on screen after it dies away, until the try is graded or the demo plays. */
function useLastPick<T>(round: number) {
  const [last, setLast] = useState<{ round: number; value: T } | null>(null)
  return [last?.round === round ? last.value : null, (value: T) => setLast({ round, value })] as const
}

/**
 * Bends (½, whole and 1½ steps; half bends only on an acoustic) and slides (up a whole step in one pick): the
 * gauge follows the pitch from the fretted note; held on the target ±20¢ for 300 ms is the mic's pass.
 */
export function GlideDrill(drill: DrillProps) {
  const neck = useNeck()
  const acoustic = useSettings((s) => s.guitar === 'acoustic')
  const [chosen, setChosen] = useState(2)
  const slide = drill.id === 'slide'
  const target = slide ? 2 : acoustic ? 1 : chosen
  const { from, to } = slide ? slideNotes(drill.tonic, neck) : bendNotes(drill.tonic, target, neck)
  const words = BENDS.find(([s]) => s === target)![1].toLowerCase()
  const heading = slide ? 'Slide up a whole step' : `Bend up ${target === 3 ? '' : 'a '}${words}`
  const grade = useGrade(drill.id, heading, () => playGlide(from.midi, target), drill.onDone)
  const [last, setLast] = useLastPick<BendResult>(grade.round)
  const track = usePitchTrack((t) => counts(t, grade.since) && setLast(bendResult(t, target)))
  const live = counts(track, grade.since)
  const shown = live ? bendResult(track, target) : last
  const passed = !!shown?.pass
  const { pass } = grade
  useEffect(() => {
    if (passed && shown) pass({ cents: shown.reached - target * 100 })
  }, [passed, shown, target, pass])

  const move = slide ? 'slide' : 'bend'
  return (
    <Frame
      drill={drill}
      grade={grade}
      heading={heading}
      mic={`With the mic on, the gauge follows your ${move} and hears when it holds.`}
      settings={
        slide || acoustic
          ? undefined
          : {
              label: 'Target',
              summary: words,
              body: (
                <Segmented
                  label="Bend up"
                  value={chosen}
                  options={BENDS.map(([s, w]) => [s, w] as const)}
                  onChange={setChosen}
                />
              ),
            }
      }
      check={<BendMeter result={shown ?? bendResult([], target)} target={target} live={!!shown} />}
      status={
        grade.micPass ? (
          <Verdict kind="pass" title="Heard it" detail={`held on the target ${shown?.heldMs ?? 300} ms`} />
        ) : live ? (
          <Verdict
            kind="info"
            title="Listening…"
            detail={`${slide ? 'slide' : 'push'} up into the hatched band and hold it`}
          />
        ) : last ? (
          <Verdict
            kind="unsure"
            title="Not sure, try again"
            detail={`reached ${last.reached}¢ of ${target * 100}, held ${last.heldMs} ms`}
          />
        ) : null
      }
      board={{
        notes: [from],
        ghosts: [to],
        // One fret apart (a half bend), the line's label would cover both notes.
        lines: to.fret - from.fret > 1 ? [{ from, to, label: move }] : [],
        label: `${slide ? 'Slide' : 'Bend'} ${music(from.note)} on string ${from.string} up to ${music(to.note)}`,
        caption: `${slide ? 'Slide' : 'Bend'} from ${music(from.note)} up to ${music(to.note)}, string ${from.string}`,
      }}
    />
  )
}

/** The pitch of the last two seconds of a pick. */
const recent = (track: PitchPoint[]) => track.filter((p) => p.t >= track.at(-1)!.t - 2)

/**
 * Vibrato on a held note, wide and slow or narrow and fast: the plot draws the pitch; the reading staying on the
 * target's rate and width for 3 cycles is the mic's pass.
 */
export function VibratoDrill(drill: DrillProps) {
  const neck = useNeck()
  const [preset, setPreset] = useState<keyof typeof vibratoTarget>('wide')
  const target = vibratoTarget[preset]
  const note = vibratoNote(drill.tonic, neck)
  const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2
  const heading = `${target.title} vibrato`
  const grade = useGrade(
    'vibrato',
    heading,
    () => playVibrato(note.midi, mid(target.rate), mid(target.width)),
    drill.onDone,
  )
  const [last, setLast] = useLastPick<PitchPoint[]>(grade.round)
  const track = usePitchTrack((t) => counts(t, grade.since) && setLast(recent(t)))
  const live = counts(track, grade.since)
  const shown = live ? recent(track) : (last ?? [])
  const result = shown.length > 20 ? vibrato(shown) : null
  const ok = onTarget(result, target)
  const { pass } = grade
  // On target since when (track time) in this pick: the pass needs it to hold for 3 cycles, as an early reading
  // over the attack can land in the band by chance.
  const since = useRef<{ pick: number; t: number } | null>(null)
  useEffect(() => {
    if (!live || !ok || !result) return void (since.current = null)
    const [pick, now] = [track[0]!.t, track.at(-1)!.t]
    if (since.current?.pick !== pick) since.current = { pick, t: now }
    if (now - since.current.t >= 3 / result.rate) pass({ cents: Math.round(result.width) })
  }, [live, ok, result, track, pass])

  return (
    <Frame
      drill={drill}
      grade={grade}
      heading={heading}
      mic="With the mic on, the plot draws your vibrato and reads its speed and width."
      settings={{
        label: 'Target',
        summary: target.title.toLowerCase(),
        body: (
          <Segmented
            label="Target"
            value={preset}
            options={[
              ['wide', 'Wide and slow'],
              ['narrow', 'Narrow and fast'],
            ]}
            onChange={setPreset}
          />
        ),
      }}
      check={<VibratoPlot track={shown} result={result} target={target} />}
      status={
        grade.micPass ? (
          <Verdict kind="pass" title="Heard it" detail={`${target.title.toLowerCase()}, steady`} />
        ) : live ? (
          <Verdict kind="info" title="Listening…" detail="hold the note and keep the vibrato going" />
        ) : last ? (
          <Verdict
            kind="unsure"
            title="Not sure, try again"
            detail={
              result ? 'off the target; see the rate and width' : 'too short to read: three cycles at least'
            }
          />
        ) : null
      }
      board={{
        notes: [note],
        label: `Vibrato on ${music(note.note)}, string ${note.string}`,
        caption: `Vibrato on ${music(note.note)}, string ${note.string}`,
      }}
    />
  )
}
