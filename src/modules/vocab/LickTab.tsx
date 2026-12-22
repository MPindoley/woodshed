import { Fretboard } from '../../fretboard/Fretboard'
import { TabStaff, type TabCol, type TabNote } from '../../fretboard/TabStaff'
import type { LickNote, NoteTech } from '../../theory/licks'
import { useNeck } from '../../ui/settings'

const SLUR: Partial<Record<NoteTech, NonNullable<TabNote['slur']>['mark']>> = {
  hammer: 'h',
  pull: 'p',
  'slide-up': '/',
  'slide-down': '\\',
}

/** A lick's notes as tab columns, one per grid step, with their marks and the degree row under them. */
function lickCols(notes: readonly LickNote[], perBeat: number, capo = 0): TabCol[] {
  // To the end of the last note's bar: a held last note doesn't add an empty bar of tab.
  const bar = 4 * perBeat
  const end = Math.ceil((Math.max(-1, ...notes.map((n) => n.at)) + 1) / bar) * bar
  return Array.from({ length: end }, (_, at) => {
    const here = notes.filter((n) => n.at === at)
    return {
      notes: here.map((n) => {
        const mark = n.tech.map((t) => SLUR[t]).find(Boolean)
        const next = notes.find((x) => x.string === n.string && x.at > n.at)
        return {
          string: n.string,
          // shortcut: a lick under a capo reads behind the capo bar as a negative fret; rare enough to leave.
          text: n.tech.includes('mute') ? 'x' : String(n.fret - capo),
          bend: n.bend,
          release: n.tech.includes('release'),
          vibrato: n.tech.includes('vibrato'),
          slur: mark && next ? { mark, to: next.at - n.at } : undefined,
        }
      }),
      under: [...here].sort((a, b) => a.string - b.string).map((n) => n.degree),
    }
  })
}

/**
 * A lick as tab, high E on top: fret numbers, bends, slurs, slides and vibrato drawn as engravers do, a bar per row,
 * the degree row under it in interval colors (degrees from the key's tonic), and the step heard now boxed.
 */
export function LickTab({
  notes,
  perBeat = 4,
  current = null,
  label,
}: {
  notes: readonly LickNote[]
  perBeat?: number
  current?: number | null
  label: string
}) {
  const { capo } = useNeck()
  return (
    <TabStaff
      cols={lickCols(notes, perBeat, capo)}
      perBeat={perBeat}
      perRow={4 * perBeat}
      current={current}
      label={label}
    />
  )
}

/** The notes sounding at a grid step (all of them when nothing plays), and the rest as ghosts. */
/** Each fretted place once (a lick repeats notes): the ones sounding at `step` lit, the rest ghosted. */
function lit(notes: LickNote[], step: number | null) {
  const once = (list: LickNote[]) => [...new Map(list.map((n) => [`${n.string}:${n.fret}`, n])).values()]
  const now = once(step === null ? notes : notes.filter((n) => n.at <= step && step < n.at + n.dur))
  const on = new Set(now.map((n) => `${n.string}:${n.fret}`))
  return { notes: now, ghosts: once(notes.filter((n) => !on.has(`${n.string}:${n.fret}`))) }
}

/** The neck under a lick: the notes in play lit, the window of the position spotlit. */
export function LickNeck({ notes, step, label }: { notes: LickNote[]; step: number | null; label: string }) {
  const frets = notes.map((n) => n.fret)
  const [lo, hi] = [Math.min(...frets), Math.max(...frets)]
  return (
    <Fretboard
      {...lit(notes, step)}
      window={notes.length && hi - lo <= 4 ? [lo, lo + 4] : undefined}
      label={label}
      caption={label}
    />
  )
}
