import { memo } from 'react'
import { midiAt, positions, TUNINGS } from '../../theory/fretboard'
import { spellFrom } from '../../theory/licks'
import { SCALES, scale } from '../../theory/scales'
import type { SongNote, SongTrack } from '../../theory/song'
import type { SectionScale } from '../../theory/song-analysis'
import type { FretNote } from '../../theory/types'
import { music } from '../../ui/music'
import { useNeck } from '../../ui/settings'
import { CaptionedNeck } from '../chord-lab/parts'

/**
 * The neck under a song: the section's scale in its place on the neck, and why that one. While the shown track plays,
 * its notes light up over that scale.
 */
export const SongNeck = memo(function SongNeck(props: {
  /** The scale of the section he is in. */
  at?: SectionScale
  /** The part on show, or the song's guitar: the neck takes its tuning and its capo. */
  track?: SongTrack
  /** What that track plays now; null while it doesn't. */
  sounding: readonly SongNote[] | null
  /** The song has more than one section: say which. */
  named: boolean
}) {
  const { at, track, sounding, named } = props
  const { frets, capo: own } = useNeck()
  const tuning = track?.tuning ?? TUNINGS.standard
  const capo = track?.capo ?? own
  const inPlace = at
    ? positions(scale(at.tonic, at.scale), { tuning, frets, capo }).filter(
        (n) => n.fret >= at.window[0] && n.fret <= at.window[1],
      )
    : []
  const playing: FretNote[] = (sounding ?? []).flatMap((n) => {
    // By pitch, whether the file counts its frets from the nut or from a capo.
    const fret = n.string ? n.midi - midiAt(tuning, n.string, 0) : -1
    // Over a section in another key, its notes count from there, like the scale's.
    const from =
      at?.key && spellFrom(at.key.tonic, n.midi, at.key.mode === 'major' ? 'major' : 'natural-minor')
    return fret >= 0 && fret <= frets ? [{ ...n, ...from, fret }] : []
  })
  const taken = new Set(playing.map((n) => `${n.string}:${n.fret}`))
  const [name] = at ? SCALES[at.scale].name.toLowerCase().split(' (') : ['']
  const label = at
    ? `${named ? `${at.section.name}: ` : ''}${at.tonic} ${name}, ${at.place}`
    : 'The song on the neck'
  return (
    // Lower than on other pages where it is a strip: the sheet needs the room.
    <div className="strip:[&_svg[role=application]]:h-[150px]">
      <CaptionedNeck
        tuning={tuning}
        capo={capo}
        notes={sounding ? playing : inPlace}
        ghosts={sounding ? inPlace.filter((n) => !taken.has(`${n.string}:${n.fret}`)) : []}
        // A spotlight would dim what the part plays outside the scale's place.
        window={sounding ? undefined : at?.window}
        label={label}
        caption={
          <span className="whitespace-normal">
            {music(label)}
            {at?.why && <span className="font-normal"> · {music(at.why)}</span>}
          </span>
        }
      />
    </div>
  )
})
