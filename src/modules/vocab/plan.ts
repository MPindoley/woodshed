// The Vocabulary page's logic: what the mic listens for, burst mode's timeline, keys and tags.
import { Note } from 'tonal'
import { IN_TUNE_CENTS, heardName, spelledWithOctave } from '../../audio/check'
import { STYLES } from '../../audio/styles'
import type { Lick, LickNote, LickStyle, LickTechnique, NoteTech } from '../../theory/licks'
import { MAJOR_KEYS, parallelMinor, relativeMinor, SCALES } from '../../theory/scales'

/** One onset the mic listens for: the pitches that answer it, its notes and their name ("E4 + A4"). */
export interface Expect {
  midis: number[]
  notes: LickNote[]
  name: string
}

/**
 * The lick as the mic hears it, one entry per onset: any note of a double stop, a bend at its fretted or bent
 * pitch. Muted notes have no pitch, and a re-picked note is heard as the one before.
 */
export function expectedNotes(notes: readonly LickNote[]): Expect[] {
  const out: Expect[] = []
  for (const at of [...new Set(notes.map((n) => n.at))].sort((a, b) => a - b)) {
    const col = notes.filter((n) => n.at === at && !n.tech.includes('mute'))
    const prev = out.at(-1)
    if (!col.length || (prev && col.every((n) => prev.midis.includes(n.midi)))) continue
    out.push({
      midis: [...new Set(col.flatMap((n) => (n.bend ? [n.midi, n.midi + n.bend] : [n.midi])))],
      notes: col,
      name: col.map((n) => spelledWithOctave(n.note, n.midi)).join(' + '),
    })
  }
  return out
}

/** How far the mic has followed the lick: `at` onsets heard in order, `strays` wrong notes since the last. */
export interface Follow {
  at: number
  strays: number
  message: string
}
export const FOLLOW_START: Follow = { at: 0, strays: 0, message: '' }
/** Wrong notes in a row the follow lets pass (a slide's passing pitches, a fumble) before it starts over. */
const STRAYS = 3

/**
 * One more heard note against the lick, in order. The right next note within ±20¢ moves on; the note before
 * (ringing, released, re-picked) is no news; anything else is named. More than three wrong notes in a row start the
 * lick over. The mic can pass a lick, never fail it.
 */
export function follow(f: Follow, heard: { midi: number; cents: number }, exp: readonly Expect[]): Follow {
  if (f.at >= exp.length) return f
  const want = exp[f.at]!
  if (want.midis.includes(heard.midi)) {
    const off = Math.round(heard.cents)
    if (Math.abs(off) > IN_TUNE_CENTS)
      return { ...f, message: `Right note, ${Math.abs(off)}¢ ${off > 0 ? 'sharp' : 'flat'}` }
    const at = f.at + 1
    return { at, strays: 0, message: at === exp.length ? 'Heard it' : `Heard ${at} of ${exp.length}` }
  }
  if (f.at > 0 && exp[f.at - 1]!.midis.includes(heard.midi)) return f
  const name = heardName(heard.midi, want.notes)
  if (f.strays + 1 > STRAYS) {
    const at = exp[0]!.midis.includes(heard.midi) ? 1 : 0
    return { at, strays: 0, message: `Heard ${name}: from the first note again` }
  }
  return { ...f, strays: f.strays + 1, message: `Heard ${name}, expected ${want.name}` }
}

export interface Section {
  kind: 'count' | 'a' | 'hold' | 'b' | 'linked'
  /** The lick's grid step where the section starts (the cursor's start). */
  from: number
  steps: number
}

/**
 * Burst mode on the lick's own grid: a bar's count-in, the first half and the second half (each from its first
 * beat), each with a bar's hold after it, then the whole lick linked and a bar to let it ring.
 */
export function burstPlan(notes: readonly LickNote[], perBeat: number): Section[] {
  const bar = 4 * perBeat
  const beat = (s: number, up: boolean) => (up ? Math.ceil(s / perBeat) : Math.floor(s / perBeat)) * perBeat
  const end = beat(Math.max(...notes.map((n) => n.at + n.dur)), true)
  const onsets = [...new Set(notes.map((n) => n.at))].sort((a, b) => a - b)
  const split = onsets[Math.ceil(onsets.length / 2)]
  const halves: Section[] =
    split === undefined
      ? []
      : [
          { kind: 'a', from: 0, steps: beat(split, true) },
          { kind: 'hold', from: 0, steps: bar },
          { kind: 'b', from: beat(split, false), steps: end - beat(split, false) },
          { kind: 'hold', from: 0, steps: bar },
        ]
  return [
    { kind: 'count', from: 0, steps: bar },
    ...halves,
    { kind: 'linked', from: 0, steps: end },
    { kind: 'hold', from: 0, steps: bar },
  ]
}

/** The section at a step of the plan's timeline, and how far into it. */
export function sectionAt(plan: readonly Section[], step: number) {
  let start = 0
  for (const s of plan) {
    if (step < start + s.steps) return { section: s, start, offset: step - start }
    start += s.steps
  }
  return null
}

/** The lick step to show at a step of the plan's timeline; null in a count-in, a hold or after the end. */
export function cursorAt(plan: readonly Section[], step: number) {
  const at = sectionAt(plan, step)
  return !at || at.section.kind === 'count' || at.section.kind === 'hold' ? null : at.section.from + at.offset
}

/** Is the lick's scale a minor one (its key is a relative minor)? */
export const isMinor = (lick: Pick<Lick, 'scale'>) => SCALES[lick.scale].tonic === 'minor'

/** The tonic a lick plays on in a week's key: a minor lick is in the minor on that tonic (C# minor in Db). */
export const lickTonic = (lick: Pick<Lick, 'scale'>, weekKey: string) =>
  isMinor(lick) ? parallelMinor(weekKey) : weekKey

/** The keys offered (CLAUDE.md), round the circle of fifths: major tonics, or their relative minors. */
export const keyOptions = (minor: boolean): string[] =>
  minor ? MAJOR_KEYS.map(relativeMinor) : [...MAJOR_KEYS]

/** Step 3's keys: the next three round the circle of fifths from the home key. */
export function nextKeys(tonic: string, minor: boolean) {
  const keys = keyOptions(minor)
  const i = keys.findIndex((k) => Note.chroma(k) === Note.chroma(tonic))
  return [1, 2, 3].map((k) => keys[(i + k) % keys.length]!)
}

/**
 * The frets a fingering takes, as shown (from the capo): its window (the lowest fret by default) and 4 more, or on
 * to the highest note when a wide home fingering reaches further.
 */
export function fretSpan(
  notes: readonly LickNote[],
  capo = 0,
  window = Math.min(...notes.map((n) => n.fret)),
) {
  const hi = Math.max(window + 4, ...notes.map((n) => n.fret))
  return `${Math.max(0, window - capo)}–${hi - capo}`
}

const TAG: Record<NoteTech, LickTechnique> = {
  bend: 'bend',
  release: 'bend',
  vibrato: 'vibrato',
  hammer: 'legato',
  pull: 'legato',
  'slide-up': 'slide',
  'slide-down': 'slide',
  mute: 'mute',
}

/** The techniques the tab's marks show, in the order they first come, then double stops. */
export function techniquesOf(notes: readonly LickNote[]): LickTechnique[] {
  const tags = new Set(notes.flatMap((n) => n.tech.map((t) => TAG[t])))
  if (notes.some((n, i) => notes.some((m, j) => i !== j && m.at === n.at))) tags.add('double-stop')
  return [...tags]
}

// Teaching default: each style's target tempo is its backing style's.
const STYLE_OF: Record<LickStyle, keyof typeof STYLES> = {
  blues: 'shuffle',
  mayer: 'ballad',
  funk: 'funk',
  country: 'country',
  'neo-soul': 'neoSoul',
}

/** The lick's target tempo (100%), the tempo of its style's backing. */
export const targetBpm = (lick: Pick<Lick, 'style'>) => STYLES[STYLE_OF[lick.style]].bpm

export const STEP_NAMES = ['Slow', 'Three positions', 'Three keys', 'In a solo', 'A variation'] as const

export const STYLE_NAMES: Record<LickStyle, string> = {
  blues: 'Blues',
  mayer: 'Expressive pentatonic', // a style, never a player's name on screen
  funk: 'Funk',
  country: 'Country',
  'neo-soul': 'Neo-soul',
}

export const TECHNIQUE_NAMES: Record<LickTechnique, string> = {
  bend: 'Bends',
  vibrato: 'Vibrato',
  legato: 'Legato',
  slide: 'Slides',
  'double-stop': 'Double stops',
  rake: 'Rakes',
  hybrid: 'Hybrid picking',
  mute: 'Muting',
}
