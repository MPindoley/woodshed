import { useMemo, useRef, useState } from 'react'
import { STYLES, type StyleId } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { localDate } from '../../practice/calendar'
import type { Routine } from '../../practice/routine'
import { lickExercise, lickShape, variationFor } from '../../practice/vocab'
import { lickNotes } from '../../theory/licks'
import { parseBars } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import { relativeMinor, SCALES } from '../../theory/scales'
import type { Key } from '../../theory/types'
import { Disclosure } from '../../ui/Disclosure'
import { useNeck } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { Readout } from '../../ui/Verdict'
import { asKey, numberedFrom, realizeBars, useHarmony } from '../harmony/store'
import { BpmControl } from '../rhythm/parts'
import { lickWindow } from './lane'
import { SoloDrill, type TakeNote } from './SoloDrill'
import { useSolo } from './store'
import { useLadder } from '../today/useAdaptive'
import { LickTab } from '../vocab/LickTab'
import { lickTonic } from '../vocab/plan'
import { scaleName } from '../scales/shapes'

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
  // The Harmony Lab chart keeps its mode and numbering, as in the Gym: a minor one plays in the week's relative minor.
  const minor = p === own && asKey(own.key).mode === 'minor'
  const key = useMemo<Key>(
    () =>
      minor ? { tonic: relativeMinor(routine.key), mode: 'minor' } : { tonic: routine.key, mode: 'major' },
    [routine.key, minor],
  )
  const bars = useMemo(
    () => realizeBars(parseBars(p.text), numberedFrom(key, own.numbering)),
    [p.text, key, own.numbering],
  )
  const style = STYLES[p.style]
  const [bpm, setBpm] = useLadder(`solo-${routine.solo.card}`, style.bpm)
  const l = routine.solo.lick
  const lick = useMemo(
    () =>
      l && {
        title: `“${l.title}”`,
        exercise: lickExercise(l.id, 'solo'),
        shape: lickShape(lickNotes(l, routine.key)),
      },
    [l, routine.key],
  )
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
      lick={lick}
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

/**
 * Today's Create block: free play over a one-chord vamp in the week's key; each take is saved, nothing graded. With
 * a lick of the day it asks for a variation (step 5) and suggests one, over the chord the lick fits and with the
 * lick's scale on the neck, where the tab sits; starring a take keeps it as that step.
 */
export function TodayCreate({ routine, onTake }: { routine: Routine; onTake: (t: TakeNote) => void }) {
  const s = useSolo()
  const l = routine.lick?.lick
  const key = useMemo(
    () => ({ tonic: l ? lickTonic(l, routine.key) : routine.key, mode: 'major' as const }),
    [l, routine.key],
  )
  const bars = useMemo(() => realizeBars(parseBars(l?.fits ?? '1'), key), [l, key])
  const [today] = useState(() => localDate(Date.now()))
  const neck = useNeck()
  const v = useMemo(() => l && variationFor(l, key.tonic, today, neck.capo), [l, key.tonic, today, neck.capo])
  const vary = l &&
    v && {
      scale: scaleName(key.tonic, l.scale),
      // Its scale, plus any note of it from outside that scale.
      degrees: [...new Set([...SCALES[l.scale].formula, ...v.notes.map((n) => n.degree)])],
      window: lickWindow(
        v.notes.map((n) => n.fret),
        neck,
      ),
    }
  const kept = useRef(false)
  const keep = (starred: boolean) => {
    if (!l || !starred || kept.current) return
    kept.current = true
    saveAttempt({
      exercise: lickExercise(l.id, 'variation'),
      item: `${l.title}: a variation`,
      result: 'pass',
      source: 'self',
    }).catch((e: unknown) => console.warn('Could not save the attempt', e))
  }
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
      vary={vary}
      onStar={keep}
      header={
        l &&
        v && (
          <section aria-label="A variation" className="flex flex-col gap-3">
            <p className="text-2xl font-extrabold">
              A variation of “{l.title}”: {v.words.toLowerCase()}
            </p>
            <StandardTuning />
            <LickTab notes={v.notes} perBeat={l.perBeat} label={`${l.title}, ${v.words}, as tab`} />
            <p className="text-base text-muted">
              Or vary it your own way. Star the take you keep: it counts as the lick&rsquo;s variation.
            </p>
          </section>
        )
      }
    />
  )
}
