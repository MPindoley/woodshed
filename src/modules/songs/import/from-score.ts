// A file as alphaTab reads it (Guitar Pro, MusicXML), mapped to the app's own song. Types only: the reader itself loads
// in `importSong.ts`, when a file is opened.
import type { model } from '@coderline/alphatab'
import { Note } from 'tonal'
import { TUNINGS } from '../../../theory/fretboard'
import { KEY_SIGNATURES } from '../../../theory/keys'
import { spellFrom, type NoteTech } from '../../../theory/licks'
import {
  barTicks,
  type Song,
  type SongBar,
  type SongBeat,
  type SongNote,
  type SongTrack,
} from '../../../theory/song'
import type { Key, Tuning } from '../../../theory/types'
import { chordsOf, repeatsOf, temposOf, text } from './score-bars'
import { placeBeats, timesOf, voicesOf, type Placed } from './score-time'

const keyOf = (score: model.Score): Key => {
  const staves = score.tracks.flatMap((t) => t.staves).filter((s) => !s.isPercussion)
  // A horn's part is written in another key than it sounds.
  const bar = (staves.find((s) => s.displayTranspositionPitch % 12 === 0) ?? staves[0])?.bars[0]
  const { tonic } = KEY_SIGNATURES[(bar?.keySignature ?? 0) + 7] ?? { tonic: 'C' }
  return bar?.keySignatureType === 1
    ? { tonic: Note.transpose(tonic, '6M'), mode: 'minor' }
    : { tonic, mode: 'major' }
}

/** The marks the app has, in the order a tab writes them. alphaTab's bends count in quarter tones. */
function techOf(n: model.Note): Pick<SongNote, 'tech' | 'bend'> {
  const tech: NoteTech[] = []
  const points = n.bendPoints?.map((p) => p.value / 2) ?? []
  const top = Math.max(0, ...points)
  // A bend held over a tie is the first note's; only its release is new.
  if (top && !(n.isContinuedBend && points[0] === top)) tech.push('bend')
  if (top && points.at(-1)! < top) tech.push('release')
  const bend = tech.length ? { bend: top } : {}
  if (n.vibrato || n.beat.vibrato) tech.push('vibrato')
  if (n.isDead) tech.push('mute')
  const [slide, to] =
    n.slideOutType === 1 || n.slideOutType === 2
      ? [true, n.slideTarget]
      : [false, n.isHammerPullOrigin ? n.hammerPullDestination : null]
  if (to && to.string === n.string && to.fret !== n.fret)
    tech.push(to.fret > n.fret ? (slide ? 'slide-up' : 'hammer') : slide ? 'slide-down' : 'pull')
  return { tech, ...bend }
}

function notesOf(beat: model.Beat, kind: SongTrack['kind'], staff: model.Staff, key: Key): SongNote[] {
  const scale = key.mode === 'major' ? 'major' : 'natural-minor'
  return beat.notes
    .filter((n) => n.isVisible && n.realValue > 0 && n.realValue < 128)
    .map((n) => {
      const strings = kind === 'strings'
      const midi = Math.round(n.realValue)
      return {
        // alphaTab counts strings from the lowest, and frets from the capo.
        string: strings ? staff.tuning.length + 1 - n.string : 0,
        fret: strings ? n.fret + staff.capo : 0,
        midi,
        ...spellFrom(key.tonic, midi, scale),
        ...(strings ? techOf(n) : { tech: [] }),
        ...(n.isTieDestination && n.tieOrigin && { tied: true as const }),
      }
    })
}

/** Up strokes and strums, then down ones, by alphaTab's numbers. */
const strokeOf = ({ pickStroke, brushType }: model.Beat): SongBeat['stroke'] => {
  if (pickStroke) return pickStroke === 1 ? 'up' : 'down'
  if (brushType) return brushType % 2 ? 'up' : 'down'
  return undefined
}

function beatOf(p: Placed, kind: SongTrack['kind'], staff: model.Staff, key: Key): SongBeat {
  const { beat, ...place } = p
  if (!beat) return { ...place, dots: 0, notes: [] }
  const stroke = strokeOf(beat)
  return {
    ...place,
    dots: beat.graceType ? 0 : (Math.min(2, beat.dots) as 0 | 1 | 2),
    ...(beat.hasTuplet && !beat.graceType && { tuplet: [beat.tupletNumerator, beat.tupletDenominator] }),
    notes: notesOf(beat, kind, staff, key),
    ...(stroke && { stroke }),
  }
}

/** General MIDI's guitars and basses, then sitar, banjo, shamisen and koto. */
const plucked = (program: number) => (program >= 24 && program < 40) || (program >= 104 && program < 108)

/**
 * The staves to read a part's tab from; none when it isn't played on strings. A part written on both kinds of staff has
 * every note twice, so only the tab counts. Guitar Pro also gives keyboards and horns a tuning and frets, on a tab it
 * keeps hidden.
 */
function tabStaves({ staves, playbackInfo }: model.Track): model.Staff[] {
  const tab = staves.filter(
    (s) =>
      s.isStringed &&
      (s.showTablature || plucked(playbackInfo.program)) &&
      s.bars.every((b) => b.voices.every((v) => v.beats.every((x) => x.notes.every((n) => n.isStringed)))),
  )
  return tab.every((s) => s.tuning.join() === tab[0]!.tuning.join()) ? tab : []
}

function tuningOf(staff: model.Staff): Tuning {
  // Low to high, and as it sounds: a transposed track is the same frets on another tuning.
  const midis = [...staff.tuning].reverse().map((m) => Math.round(m - staff.transpositionPitch))
  const known = Object.values(TUNINGS).find(
    (t) => t.strings.length === midis.length && t.strings.every((s, i) => Note.midi(s) === midis[i]),
  )
  const strings = midis.map((m) => Note.fromMidi(m))
  return known ?? { id: 'file', name: strings.map((s) => Note.get(s).pc).join(' '), strings }
}

/** What changes the music and has no place in the app's song, in words. */
function lost(score: model.Score, left: Set<string>) {
  const jumps = score.masterBars.some((m) => [...(m.directions ?? [])].some((d) => d >= 5))
  if (jumps) left.add('Jumps like D.S. and Coda: the song plays straight through.')
  const beats = score.masterBars.flatMap((_, i) => voicesOf(score, i)).flatMap((v) => v.beats)
  if (beats.some((b) => b.hasWhammyBar)) left.add('Whammy bar moves: the notes stay where they are.')
  if (beats.some((b) => b.isTremolo || b.notes.some((n) => n.isTrill)))
    left.add('Trills and tremolo picking: the note is played once.')
}

/** The app's own song from a file's score. `fileName` names it when the file doesn't. */
export function songFromScore(score: model.Score, fileName: string): Song {
  const left = new Set<string>()
  const key = keyOf(score)
  const { times, pickup } = timesOf(score)
  const tempos = temposOf(score, left)
  const repeats = repeatsOf(score)

  const placed = score.tracks.map((track) =>
    track.staves.map((staff, s) =>
      score.masterBars.map((m, i) =>
        (staff.bars[i]?.voices ?? []).flatMap((v) =>
          v.isEmpty
            ? []
            : placeBeats(v, s * 4 + v.index, barTicks({ time: times[i]! }), i ? 0 : pickup, m.tripletFeel),
        ),
      ),
    ),
  )
  const chords = chordsOf(
    score.masterBars.map((_, i) => placed.flat().flatMap((bars) => bars[i]!)),
    key,
    left,
  )
  lost(score, left)

  const tracks = score.tracks.map((track, t): SongTrack => {
    const drums = !!track.staves[0]?.isPercussion
    const tab = drums ? [] : tabStaves(track)
    const kind = drums ? 'drums' : tab.length ? 'strings' : 'other'
    const staves = tab.length ? tab : track.staves
    const played = score.masterBars.map((_, i) =>
      staves
        .flatMap((s) => placed[t]![s.index]![i]!.map((p) => beatOf(p, kind, s, key)))
        .sort((a, b) => a.at - b.at || a.voice - b.voice),
    )
    const voices = [...new Set(played.flat().map((b) => b.voice))].sort((a, b) => a - b)
    return {
      name: text(track.name) || `Track ${t + 1}`,
      kind,
      ...(tab[0] && { tuning: tuningOf(tab[0]), capo: tab[0].capo }),
      // Counted from 0, whichever staff or voice the file keeps them in.
      bars: played.map((bar) => bar.map((b) => ({ ...b, voice: voices.indexOf(b.voice) }))),
    }
  })

  const bars = score.masterBars.map((m, i): SongBar => {
    const section = text(m.section?.text) || text(m.section?.marker)
    return {
      time: times[i]!,
      ...(i && tempos[i] !== tempos[i - 1] && { bpm: tempos[i]! }),
      ...(section && { section }),
      ...repeats[i],
      ...chords[i]!,
    }
  })
  return {
    id: `song-${crypto.randomUUID()}`,
    title: text(score.title) || text(fileName.replace(/\.[^.]+$/, '')) || 'Untitled',
    source: 'file',
    time: Date.now(),
    key,
    bpm: tempos[0] ?? 120,
    bars,
    tracks,
    ...(left.size && { left: [...left] }),
  }
}
