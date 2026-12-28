// A small song for tests and for building against (original): two sections, a repeat with two endings, a guitar track.
import { spellFrom } from './licks'
import { midiAt, TUNINGS } from './fretboard'
import { QUARTER, type Song, type SongBar, type SongBeat } from './song'

const one = { degree: '1', quality: 'maj', at: 0 } as const
const four = { degree: '4', quality: 'maj', at: 0 } as const
const five = { degree: '5', quality: '7', at: 0 } as const
const six = { degree: '6', quality: 'min', at: 0 } as const
const bar = (patch: Partial<SongBar>): SongBar => ({ time: [4, 4], chords: [], ...patch })

/** Four quarters: [string, fret], or null for a rest. */
const quarters = (...places: ([number, number] | null)[]): SongBeat[] =>
  places.map((p, i) => {
    const midi = p && midiAt(TUNINGS.standard, p[0], p[1])
    return {
      at: i * QUARTER,
      dur: QUARTER,
      value: 4,
      dots: 0,
      voice: 0,
      notes:
        p && midi ? [{ string: p[0], fret: p[1], midi, ...spellFrom('G', midi, 'major'), tech: [] }] : [],
    }
  })

export const SONG: Song = {
  id: 'fixture',
  title: 'Two rooms',
  source: 'file',
  time: 1,
  key: { tonic: 'G', mode: 'major' },
  bpm: 96,
  style: 'pop',
  bars: [
    bar({ section: 'Verse', open: true, chords: [one] }),
    bar({ chords: [four] }),
    bar({ endings: [1], close: 2, chords: [five] }),
    bar({ endings: [2], chords: [{ ...five }, { ...one, at: 2 * QUARTER, hit: 'push' }] }),
    bar({ section: 'Chorus', chords: [six] }),
    bar({ chords: [{ ...four, hit: 'hold' }] }),
    bar({ chords: [{ ...one, bass: '3' }] }),
    bar({ chords: [], silent: true }),
  ],
  tracks: [
    {
      name: 'Guitar',
      kind: 'strings',
      tuning: TUNINGS.standard,
      capo: 0,
      bars: [
        quarters([3, 0], [2, 0], [2, 3], [1, 3]),
        quarters([3, 0], [2, 1], [1, 0], [2, 1]),
        quarters([4, 0], [3, 2], [2, 1], null),
        quarters([4, 0], [3, 2], [2, 0], [3, 0]),
        quarters([4, 2], [3, 0], [2, 0], [1, 0]),
        quarters([3, 0], [2, 1], [1, 0], null),
        quarters([5, 2], [3, 0], [2, 0], [2, 3]),
        quarters(null, null, [3, 0], null),
      ],
    },
  ],
}
