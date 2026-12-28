// Level 1's pieces, written for this app. Tab is in 8ths (three characters each), high E on top.
import type { Song } from '../song'
import { STUDY } from '../studies'
import { piece, strummed } from './track'

const EIGHTH = 480
const BLANK =
  '|------------------------|------------------------|------------------------|------------------------|'

// Unit 1.7's study with its chords: the tune, the tune turned to the 5, broken chords, the tune home.
const study = piece({
  id: 'piece-kitchen-window',
  title: 'Kitchen Window',
  level: 1,
  about: 'Reading, and picking through chords one note at a time: the study, with a band',
  key: { tonic: STUDY.tonic, mode: 'major' },
  bpm: 80,
  style: 'ballad',
  step: EIGHTH,
  tracks: ['Guitar'],
  stretches: [
    { section: 'Tune', chart: '1 4 57 1', tabs: [STUDY.parts[0].tab] },
    { section: 'Turn', chart: '1 4 57 5', tabs: [STUDY.parts[1].tab] },
    { section: 'Middle', chart: '6- 4 2- 5', tabs: [STUDY.parts[2].tab] },
    { section: 'Home', chart: '1 4 57 1', tabs: [STUDY.parts[3].tab] },
  ],
})

// A song to strum: open chords and an even hand in the verse; in the chorus, triads that climb and a held upstroke.
const VERSE = 'D. D. DU D.'
const CHORUS = 'D. DU .U DU'
const song = piece({
  id: 'piece-two-streets-over',
  title: 'Two Streets Over',
  level: 1,
  about: 'Strumming a whole song: open chords in the verse, small triads up the neck in the chorus',
  key: { tonic: 'D', mode: 'major' },
  bpm: 92,
  style: 'pop',
  step: EIGHTH,
  tracks: ['Guitar', 'Tune'],
  stretches: [
    {
      section: 'Verse',
      chart: '1 1 4 1',
      marks: { 0: { open: true } },
      tabs: [
        strummed(['xx0232', VERSE], ['xx0232', VERSE], ['320003', VERSE], ['xx0232', 'D. D. D. r.']),
        [
          'e|2--------0--2-----5-----|------------------------|------------------7-----|5-----------------------|',
          'B|------------------------|3-----------------------|8--------7--8-----------|------------------------|',
          `G${BLANK}`,
          `D${BLANK}`,
          `A${BLANK}`,
          `E${BLANK}`,
          ' |------------------------|------------------r-----|------------------------|------------------r-----|',
        ],
      ],
    },
    {
      chart: '6- 4 1 5',
      tabs: [
        strummed(['xx4432', VERSE], ['320003', VERSE], ['xx0232', VERSE], ['x02220', 'D. r. D. DU']),
        [
          'e|2--------0--2-----5-----|7-----------------------|5-----2-----2--0--------|0-----------------------|',
          'B|------------------------|------------------------|------------------3-----|------------------------|',
          `G${BLANK}`,
          `D${BLANK}`,
          `A${BLANK}`,
          `E${BLANK}`,
          ' |------------------------|------------------r-----|------------------------|------------------r-----|',
        ],
      ],
    },
    {
      section: 'Chorus',
      chart: '4 5 6- 1',
      tabs: [
        strummed(['xxx433', CHORUS], ['xxx655', CHORUS], ['xxx777', CHORUS], ['xxx775', 'D. .. r. DU']),
        [
          'e|7-----------10----------|9--------7--5-----------|7--------5--------------|5-----------------------|',
          'B|------------------------|------------------------|------------7-----------|------------------------|',
          `G${BLANK}`,
          `D${BLANK}`,
          `A${BLANK}`,
          `E${BLANK}`,
          ' |------------------------|------------------------|------------------------|------------------r-----|',
        ],
      ],
    },
    {
      chart: '4 5 1 5 1',
      marks: { 3: { endings: [1], close: 2 }, 4: { endings: [2] } },
      tabs: [
        strummed(
          ['xxx433', CHORUS],
          ['xxx655', CHORUS],
          ['xxx775', CHORUS],
          ['xxx655', 'D. D. D. r.'],
          ['xxx775', 'D. D. D. DU'],
        ),
        [
          'e|7-----------10----------|12-------10-9-----------|10----------------------|9-----------------------|10----------------------|',
          'B|------------------------|------------------------|------------10----------|------------------------|------------------------|',
          `G${BLANK}------------------------|`,
          `D${BLANK}------------------------|`,
          `A${BLANK}------------------------|`,
          `E${BLANK}------------------------|`,
          ' |------------------------|------------------------|------------------------|------------r-----------|------------------r-----|',
        ],
      ],
    },
    {
      section: 'Ending',
      chart: '4 5 1',
      tabs: [
        strummed(['xxx433', CHORUS], ['xxx655', 'D. D. D. r.'], ['xx0232', 'D. .. .. ..']),
        [
          'e|7-----------10----------|9-----------12----------|10----------------------|',
          ...['B', 'G', 'D', 'A', 'E'].map((s) => `${s}|${'-'.repeat(72)}|`),
        ],
      ],
    },
  ],
})

// A riff that asks, then answers; the same shape one string over on the 4; a B section that climbs through broken
// chords. The second guitar plays in the riff's holes.
const HOLE = 'r. Dr .. ..'
const riff = piece({
  id: 'piece-loose-gravel',
  title: 'Loose Gravel',
  level: 1,
  about: '8ths and rests on the low strings: a riff, the same shape one string over, and broken chords',
  key: { tonic: 'E', mode: 'minor' },
  bpm: 100,
  style: 'pop',
  step: EIGHTH,
  tracks: ['Guitar', 'Chords'],
  stretches: [
    {
      section: 'Riff',
      chart: '1-7 1-7 1-7 1-7',
      marks: { 0: { open: true } },
      tabs: [
        [
          `e${BLANK}`,
          `B${BLANK}`,
          `G${BLANK}`,
          'D|------------------------|0-----------------------|------------------------|0-----------------------|',
          'A|------------------0--2--|------2-----0-----------|------------------0--2--|------2--0--------------|',
          'E|0--------0--3-----------|------------------------|0--------0--3-----------|------------0-----------|',
          ' |------r-----------------|---r-----------r--------|------r-----------------|---r--------------r-----|',
        ],
        strummed(['xxx453', HOLE], ['xxx453', 'r. .. .U Dr'], ['xxx453', HOLE], ['xxx453', 'r. .. .. Dr']),
      ],
    },
    {
      chart: '4-7 4-7 1-7 1-7',
      marks: { 3: { close: 2 } },
      tabs: [
        [
          `e${BLANK}`,
          `B${BLANK}`,
          'G|------------------------|0-----------------------|------------------------|------------------------|',
          'D|------------------0--2--|------2-----0-----------|------------------------|0-----------------------|',
          'A|0--------0--3-----------|------------------------|------------------0--2--|------2--0--------------|',
          'E|------------------------|------------------------|0--------0--3-----------|------------0-----------|',
          ' |------r-----------------|---r-----------r--------|------r-----------------|---r--------------r-----|',
        ],
        strummed(['xxx555', HOLE], ['xxx555', 'r. .. .U Dr'], ['xxx453', HOLE], ['xxx453', 'r. .. .. Dr']),
      ],
    },
    {
      section: 'Climb',
      chart: 'b6 b7 1- 57',
      tabs: [
        [
          `e${BLANK}`,
          'B|------------------------|------------------------|------------0-----------|------------------------|',
          'G|------------0-----------|------------2-----------|---------0--------------|2-----------------------|',
          'D|---------2--------------|0--------4--------------|2-----------------------|---------4--1-----------|',
          'A|3-----------------------|------------------------|------------------------|------------------2-----|',
          `E${BLANK}`,
        ],
        strummed(
          ['xxx553', 'D. .U .. r.'],
          ['xxx775', 'D. .U .. r.'],
          ['xxx987', 'D. .U .. r.'],
          ['xxx877', 'D. .. D. r.'],
        ),
      ],
    },
    {
      section: 'Home',
      chart: '1-7 1-7 (b6 b7) 1-',
      tabs: [
        [
          `e${BLANK}`,
          `B${BLANK}`,
          `G${BLANK}`,
          'D|------------------------|0-----------------------|------------0--------0--|2-----------------------|',
          'A|------------------0--2--|------2--0--------------|3--------3--------------|2-----------------------|',
          'E|0--------0--3-----------|------------0-----------|------------------------|0-----------------------|',
          ' |------r-----------------|---r--------------r-----|------r-----------r-----|D-----------------------|',
        ],
        strummed(
          ['xxx453', HOLE],
          ['xxx453', 'r. .. .. Dr'],
          ['xxx553', 'D. Dr'],
          ['xxx775', 'D. Dr'],
          ['xxx987', 'D. .. .. ..'],
        ),
      ],
    },
  ],
})

export const LEVEL_1: readonly Song[] = [study, song, riff]
