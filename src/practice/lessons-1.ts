// Level 1's lessons. The words are the teacher's; lessons.test.ts checks what they claim against the theory engine.
import { placeInWindow } from '../theory/caged'
import { positionRun, runPositions } from '../theory/runs'
import { chordsInScale, scale } from '../theory/scales'
import { triads, type Inversion, type StringSet, type TriadQuality } from '../theory/triads'
import type { FretNote } from '../theory/types'
import { voicings } from '../theory/voicings'
import { line, rhythm, run, spot, strums, together, tune, type Lesson } from './lesson-lines'

/** A scale in a fret window from its lowest note up (`from` a place on), `count` notes. */
const climbing = (
  tonic: string,
  lo: number,
  hi: number,
  from: [string: number, fret: number],
  count: number,
) => {
  const notes = placeInWindow(scale(tonic, 'major'), lo, hi).sort((a, b) => a.midi - b.midi)
  const i = notes.findIndex((n) => n.string === from[0] && n.fret === from[1])
  return notes.slice(i, i + count)
}

const triad = (root: string, q: TriadQuality, inv: Inversion, set: StringSet, minFret = 1) =>
  triads(root, q, inv, set).find((t) => t.every((n) => n.fret >= minFret))!
const open = (root: string) => voicings(root, 'maj', { type: 'open' })[0]!.notes

/** The seven triads of C in root position, going up one string set. */
const climb = chordsInScale('C', 'major').map((c) => triad(c.root, c.quality as TriadQuality, 0, '5-4-3', 0))

const oneString = run([3, 5, 7, 8, 10, 12, 14, 15].map((fret) => spot(5, fret)))
const eShape = runPositions('G', 'major').find((p) => p.letter === 'E')!.notes
const twoOctaves = [...eShape]
  .sort((a, b) => a.midi - b.midi)
  .filter((n) => n.midi >= spot(6, 3).midi && n.midi <= spot(1, 3).midi)
const thirds = positionRun(eShape, 'G', 'thirds').slice(0, 15)

/** A melody of [string, fret, steps] over a low C plucked again every `every` steps. */
const overC = (melody: readonly (readonly [number, number, number])[], every = 8) => {
  const notes = tune('C', 'major', melody)
  const steps = notes.at(-1)!.at + notes.at(-1)!.dur
  const lows = Array.from({ length: Math.ceil(steps / every) }, (_, i) => i * every)
  return [...lows.flatMap((at) => together([spot(5, 3)], at, Math.min(every, steps - at))), ...notes]
}

// An original line for "four bars at a time": bar 3 is bar 1 again.
const BARS = {
  one: [
    [3, 0, 4],
    [2, 0, 4],
    [2, 3, 8],
  ],
  two: [
    [2, 1, 4],
    [2, 0, 4],
    [3, 2, 8],
  ],
  four: [
    [2, 1, 2],
    [2, 0, 2],
    [3, 2, 4],
    [3, 0, 8],
  ],
} as const
const inG = (label: string, bars: (readonly (readonly [number, number, number])[])[], bpm: number) =>
  line(label, tune('G', 'major', bars.flat()), { tonic: 'G', bpm, show: 'tab' })

const flat = (n: FretNote[]) => run(n, 2)

export const LEVEL_1 = {
  '1.1': {
    cards: [
      {
        title: 'Seven letters, two small gaps',
        text: 'The plain notes run A to G, then A again. B to C and E to F are one fret apart; the others are two. Learn strings 6 and 5 first. On string 6: open E, F at 1, G at 3, A at 5.',
        line: line(
          'The plain notes on strings 6 and 5',
          run([0, 1, 3, 5, 7, 8].map((f) => spot(6, f)).concat([0, 2, 3, 5, 7, 8].map((f) => spot(5, f)))),
          { names: true },
        ),
      },
      {
        title: 'The same letter, an octave up',
        text: 'Every note comes back higher up. From strings 6 and 5 it is two strings over and two frets up. From strings 4 and 3, go three frets up, because strings 3 and 2 are tuned one fret closer than the rest.',
        line: line(
          'C from strings 5 and 6, an octave at a time',
          run([spot(5, 3), spot(3, 5), spot(1, 8), spot(6, 8), spot(4, 10), spot(2, 13)], 4),
          { names: true },
        ),
      },
      {
        title: 'One place, two names',
        text: 'Between F and G there is one more fret. Going up from F it is F#, F sharp; coming down from G it is Gb, G flat. Same place, same sound. The key decides: D major says F#, Db major says Gb.',
        line: line(
          'F, F# and G, then back down through Gb',
          run([...[1, 2, 3].map((f) => spot(6, f, 'D')), ...[3, 2, 1].map((f) => spot(6, f, 'Db'))], 4, 4),
          { names: true, changes: true },
        ),
      },
      {
        title: 'Two steps to any note',
        text: 'Say you need Bb on string 4. On string 6, Bb is one fret above A: fret 6. Now the octave shape: string 4, fret 8. That is how you find notes in today’s drill. Say each name out loud as you play it.',
        line: line(
          'Bb on string 6, then on string 4',
          run([spot(6, 5, 'Bb'), spot(6, 6, 'Bb'), spot(4, 8, 'Bb')], 4),
          {
            names: true,
          },
        ),
      },
    ],
    question: {
      question: 'Where is Eb on string 3?',
      answer:
        'E on string 5 is fret 7, so Eb is fret 6. Two strings over and two frets up: string 3, fret 8.',
      line: line('Eb on string 5, then on string 3', run([spot(5, 6, 'Eb'), spot(3, 8, 'Eb')], 4), {
        names: true,
      }),
    },
    recall: [
      {
        question: 'Which two pairs of plain notes are only one fret apart?',
        answer: 'B and C, and E and F. Between all the others there is a fret to spare.',
        line: line(
          'E to F on string 6, B to C on string 5',
          run([spot(6, 0), spot(6, 1), spot(5, 2), spot(5, 3)], 4),
          {
            names: true,
          },
        ),
      },
      {
        question: 'Open string 4 is D. Where is D an octave up, on string 2?',
        answer: 'String 2, fret 3. From strings 4 and 3 the octave is three frets up, not two.',
        line: line('D on string 4, then on string 2', run([spot(4, 0, 'D'), spot(2, 3, 'D')], 4), {
          names: true,
        }),
      },
      {
        question: 'What is the other name of G#, and where is it on string 6?',
        answer: 'Ab, at fret 4: one fret above G, one fret below A.',
        line: line(
          'G, Ab and A on string 6',
          run(
            [3, 4, 5].map((f) => spot(6, f, 'Ab')),
            4,
          ),
          { names: true },
        ),
      },
    ],
  },

  '1.2': {
    cards: [
      {
        title: 'Three notes: 1 3 5',
        text: 'A triad takes every other note of the scale: 1 3 5. In C that is C E G. Lower the 3 by a fret and it is minor, 1 b3 5. Lower the 5 too: diminished, 1 b3 b5. Hear it darken.',
        line: line(
          'C major, C minor, C diminished on strings 4-3-2',
          strums((['maj', 'min', 'dim'] as const).map((q) => triad('C', q, 0, '4-3-2'))),
          { changes: true },
        ),
      },
      {
        title: 'Three ways to stack it',
        text: 'With the 1 at the bottom it is in root position. Move the 1 to the top: 1st inversion, 3 5 1. Now put the 3 over it: 2nd inversion, 5 1 3, low to high. Same chord, same strings, further up the neck.',
        line: line(
          'C major on strings 3-2-1: root position, 1st, 2nd inversion',
          strums(([0, 1, 2] as const).map((i) => triad('C', 'maj', i, '3-2-1'))),
          { changes: true },
        ),
      },
      {
        title: 'The top note is the tune',
        text: 'The ear follows the highest note. Root position puts the 5 on top, 1st inversion the 1, 2nd inversion the 3. Choose your inversions and the chords play a melody. Here C, F, G and C carry G A B C on top.',
        line: line(
          'C, F, G, C on strings 3-2-1, the top note climbing',
          strums([
            triad('C', 'maj', 0, '3-2-1'),
            triad('F', 'maj', 2, '3-2-1'),
            triad('G', 'maj', 2, '3-2-1'),
            triad('C', 'maj', 1, '3-2-1'),
          ]),
          { changes: true, names: true },
        ),
      },
      {
        title: 'Seven chords in a key',
        text: 'Build a triad on each note of a major key: the 1, 4 and 5 are major, the 2, 3 and 6 minor, the 7 diminished. That holds in every key. Today you climb all seven on one string set: 6-5-4, 5-4-3, 4-3-2 or 3-2-1.',
        line: line('The seven triads of C on strings 5-4-3', strums(climb, 4), { changes: true }),
      },
    ],
    question: {
      question: 'A major triad has its 3 at the bottom. Which inversion is it, and which note is on top?',
      answer: '1st inversion: 3 5 1, low to high. The 1 is on top.',
      line: line('C major, 1st inversion, on strings 3-2-1', strums([triad('C', 'maj', 1, '3-2-1')], 12)),
    },
    recall: [
      {
        question: 'How do you turn a major triad into a minor one?',
        answer: 'Lower the 3 by one fret. The 1 and the 5 stay where they are.',
        line: line(
          'C major, then C minor',
          strums((['maj', 'min'] as const).map((q) => triad('C', q, 0, '4-3-2'))),
          { changes: true },
        ),
      },
      {
        question: 'Which three triads of a major key are major?',
        answer: 'The 1, the 4 and the 5. The 2, 3 and 6 are minor, and the 7 is diminished.',
      },
      {
        question: 'Which inversion puts the 3 on top?',
        answer: '2nd inversion: 5 1 3, low to high.',
        line: line('C major, 2nd inversion, on strings 3-2-1', strums([triad('C', 'maj', 2, '3-2-1')], 12)),
      },
    ],
  },

  '1.3': {
    cards: [
      {
        title: 'One pattern of steps',
        text: 'Here is C major on one string. The steps are two frets, two, one, two, two, two, one. Two frets is a whole step, one fret a half step. The half steps fall from 3 to 4 and from 7 to 1.',
        line: line('C major along string 5', oneString),
      },
      {
        title: 'Why keys have sharps or flats',
        text: 'Start the same pattern on D and two notes must go up a fret, to F# and C#. Two sharps: D major. One flat, Bb: F major. C major needs none. Written once at the start of a staff, they count for every line.',
        line: line('D major, one octave', run(climbing('D', 4, 7, [5, 5], 8), 2, 2), {
          tonic: 'D',
          show: 'staff',
          names: true,
          bpm: 70,
        }),
      },
      {
        title: 'Five places on the neck',
        text: 'The scale covers the neck in five positions, one around each open chord shape: C A G E D. Each is at most five frets wide, so the hand hardly moves. This is G major around the E shape, two octaves.',
        line: line('G major around the E shape, two octaves', flat(twoOctaves), { tonic: 'G', bpm: 100 }),
      },
      {
        title: 'Skip a note: 3rds',
        text: 'Play 1 3, then 2 4, then 3 5, and the scale stops sounding like a ladder. Your drill runs a position straight first, then in 3rds, in threes and in fours. Clean runs raise the tempo, so start slow enough to be clean.',
        line: line('G major in 3rds, around the E shape', thirds, { tonic: 'G' }),
      },
    ],
    question: {
      question: 'Where are the two half steps in a major scale?',
      answer: 'Between 3 and 4, and between 7 and 1. All the other steps are whole steps.',
      line: line('C major along string 5', oneString),
    },
    recall: [
      {
        question: 'Start the major pattern on A. Which notes need a sharp?',
        answer: 'Three: F#, C# and G#. That is the key signature of A major.',
        line: line('A major, one octave', run(climbing('A', 4, 8, [6, 5], 8), 2, 2), {
          tonic: 'A',
          show: 'staff',
          names: true,
          bpm: 70,
        }),
      },
      {
        question: 'Which major key has one flat, and which note is it?',
        answer: 'F major. The flat is Bb, its 4.',
        line: line('F major, one octave', run(climbing('F', 0, 4, [4, 3], 8), 2, 2), {
          tonic: 'F',
          show: 'staff',
          names: true,
          bpm: 70,
        }),
      },
      {
        question: 'G major has one sharp. Which degree of the scale is it?',
        answer: 'The 7: the 7 of G is F#, one fret under G.',
        line: line('F# to G', run([spot(4, 4, 'G'), spot(3, 0, 'G')], 4), { tonic: 'G', names: true }),
      },
    ],
  },

  '1.4': {
    cards: [
      {
        title: 'Count what you play',
        text: 'Four beats to the bar: count 1 2 3 4. A quarter note lasts one beat. 8th notes go two to a beat: “1 and 2 and”. Tap your foot on the numbers; it comes up on every “and”.',
        line: line(
          'A bar of quarters, then a bar of 8ths',
          [
            ...rhythm('x---x---x---x---'),
            ...rhythm('x-x-x-x-x-x-x-x-').map((n) => ({ ...n, at: n.at + 16 })),
          ],
          { show: 'staff', click: true, bpm: 80 },
        ),
      },
      {
        title: 'Four to a beat',
        text: '16th notes go four to a beat: “1 e and a”. Let your hand swing down and up through all four, whether it strikes or not: down on the number and the “and”, up on the e and the a.',
        line: line('A bar with 16ths: count it, and watch the hand', rhythm('x-xxx---x-xxx---'), {
          show: 'rhythm',
          click: true,
          bpm: 60,
        }),
      },
      {
        title: 'Rests count too',
        text: 'A rest is counted like a note; you just don’t strike. Here beat 1 starts with a rest, so your first hit is on the “and”. The hand still swings down on the 1, past the strings. That keeps a late hit on time.',
        line: line('A bar that starts with an 8th rest', rhythm('..x-x---x---x---'), {
          show: 'staff',
          click: true,
          bpm: 60,
        }),
      },
      {
        title: 'The foot is the clock',
        text: 'When a rhythm gets busy, the foot wants to follow the hand. Don’t let it: it taps four, always. Today every line is new. Count it out loud once, then strum it on muted strings with the click.',
        line: line('A new bar: count it, then strum it', rhythm('x-x-x---x-xxx---'), {
          show: 'staff',
          click: true,
          bpm: 60,
        }),
      },
    ],
    question: {
      question: 'How do you count a bar of 8th notes, and when does your foot tap?',
      answer: '“1 and 2 and 3 and 4 and”. The foot taps on the numbers and comes up on every “and”.',
      line: line('A bar of 8ths', rhythm('x-x-x-x-x-x-x-x-'), { show: 'rhythm', click: true, bpm: 80 }),
    },
    recall: [
      {
        question: 'How many 8th notes fill a bar of four beats?',
        answer: 'Eight: two to a beat.',
        line: line('A bar of 8ths', rhythm('x-x-x-x-x-x-x-x-'), { show: 'staff', click: true, bpm: 80 }),
      },
      {
        question: 'What does your strumming hand do during a rest?',
        answer: 'It keeps swinging in time, past the strings. The rest is counted like a note.',
        line: line('Rests on beats 2 and 4', rhythm('x---....x---....'), {
          show: 'rhythm',
          click: true,
          bpm: 80,
        }),
      },
      {
        question: 'How do you count four 16ths on beat 2, and which are down strokes?',
        answer: '“2 e and a”. The number and the “and” are down, the e and the a are up.',
        line: line('Four 16ths on beat 2', rhythm('x---xxxxx---x---'), {
          show: 'rhythm',
          click: true,
          bpm: 60,
        }),
      },
    ],
  },

  '1.5': {
    cards: [
      {
        title: 'Lines and spaces',
        text: 'Each step on the staff, from a line to the next space and on, is the next letter. The lines are E G B D F, bottom to top; the spaces spell F A C E. From a note you know, count up or down.',
        line: line('From the bottom line to the top line', run(climbing('C', 0, 4, [4, 2], 9), 2, 8), {
          show: 'staff',
          names: true,
          bpm: 60,
        }),
      },
      {
        title: 'Written high, sounding low',
        text: 'Guitar music is written an octave higher than it sounds, so that it fits one staff. The bottom line, E, is string 4 at fret 2. Open strings 6 and 5 hang below the staff, on short extra lines.',
        line: line(
          'Open strings 6, 5 and 4, then the bottom line',
          run([spot(6, 0), spot(5, 0), spot(4, 0), spot(4, 2)], 4, 4),
          { show: 'staff', names: true },
        ),
      },
      {
        title: 'One finger for each fret',
        text: 'First position is frets 1 to 4, a finger for each, plus the open strings. In G major the sharp at the start makes every F an F#: on string 4 it moves from fret 3 to fret 4.',
        line: line(
          'G major in first position, from open string 4',
          run(climbing('G', 0, 4, [4, 0], 8), 2, 2),
          {
            tonic: 'G',
            show: 'staff',
            names: true,
            bpm: 70,
          },
        ),
      },
      {
        title: 'How long, not only which',
        text: 'A half note lasts two beats, a quarter one, an 8th half a beat. Today you read four new bars. Look for the key, the lowest note and the highest. Then keep going, even past a mistake: the beat comes first.',
        line: line(
          'Two bars: a half, quarters and 8ths',
          tune('C', 'major', [
            [2, 1, 8],
            [2, 3, 4],
            [1, 0, 4],
            [2, 3, 2],
            [2, 1, 2],
            [2, 0, 2],
            [2, 3, 2],
            [2, 1, 8],
          ]),
          { show: 'staff', names: true, bpm: 80, click: true },
        ),
      },
    ],
    question: {
      question: 'A note sits in the third space from the bottom. What is it, and where do you play it?',
      answer: 'C: string 2, fret 1. The spaces spell F A C E, so the third one is C.',
      line: line('C, third space', run([spot(2, 1)], 8, 16), { show: 'staff', names: true }),
    },
    recall: [
      {
        question: 'What do the four spaces of the staff spell, from the bottom?',
        answer: 'F A C E. The lines around them are E G B D F.',
        line: line('The four spaces', run([spot(4, 3), spot(3, 2), spot(2, 1), spot(1, 0)], 4, 4), {
          show: 'staff',
          names: true,
        }),
      },
      {
        question: 'Which note is on the middle line, and where is it in first position?',
        answer: 'B: string 2, open.',
        line: line('B, middle line', run([spot(2, 0)], 8, 16), { show: 'staff', names: true }),
      },
      {
        question: 'There is one sharp at the start of the staff. What changes as you read?',
        answer: 'Every F becomes F#, high or low. The key is G major, or E minor.',
        line: line('F# low and high', run([spot(4, 4, 'G'), spot(1, 2, 'G')], 8, 8), {
          tonic: 'G',
          show: 'staff',
          names: true,
        }),
      },
    ],
  },

  '1.6': {
    cards: [
      {
        title: 'Home, and the way back',
        text: 'The low C is home: the 1. Every other note has its own pull. The 5 is steady, the 3 sweet. The 7 leans up a half step into 1, and the 4 leans down a half step into 3.',
        line: line(
          'Over C: 5, 3, then 7 to 1, then 4 to 3',
          overC([
            [1, 3, 4],
            [1, 0, 4],
            [2, 0, 4],
            [2, 1, 4],
            [1, 1, 4],
            [1, 0, 4],
          ]),
          { bpm: 80 },
        ),
      },
      {
        title: 'Four kinds of triad',
        text: 'Four chords of three notes, all built on C: major, minor, diminished, augmented. Minor lowers the 3 of major. Diminished lowers the 5 too, and sounds tight. Augmented raises the 5 of major, and floats. Listen for the 3 first, then the 5.',
        line: line(
          'C major, minor, diminished, augmented',
          strums((['maj', 'min', 'dim', 'aug'] as const).map((q) => triad('C', q, 0, '4-3-2'))),
          { changes: true },
        ),
      },
      {
        title: 'Home, away, back',
        text: 'Three chords carry a great many songs: the 1, the 4 and the 5. The 1 is home. The 4 steps away from it. The 5 pulls hardest to get back, because it holds the 7. In G they are G, C and D.',
        line: line('1 4 5 1 in G', strums(['G', 'C', 'D', 'G'].map(open)), {
          tonic: 'G',
          changes: true,
          chart: '1 4 5 1',
        }),
      },
      {
        title: 'Sing it home',
        text: 'Here the 5 walks home: 5 4 3 2 1. When a note puzzles you today, sing it, then sing your way down or up to home and count the steps. That gives you its name. “Not sure” is a fine answer too.',
        line: line(
          'From 5 down to 1 over C',
          overC([
            [1, 3, 4],
            [1, 1, 4],
            [1, 0, 4],
            [2, 3, 4],
            [2, 1, 8],
          ]),
          { bpm: 80 },
        ),
      },
    ],
    question: {
      question: 'Over home, a note leans down a half step and settles. Which two degrees did you hear?',
      answer: 'The 4 falling to the 3. The other half step, 7 to 1, goes up.',
      line: line(
        'Over C: 4 to 3, then 7 to 1',
        overC([
          [1, 1, 4],
          [1, 0, 4],
          [2, 0, 4],
          [2, 1, 4],
        ]),
        { bpm: 80 },
      ),
    },
    recall: [
      {
        question: 'Which degree leans up into home?',
        answer: 'The 7, a half step under the 1.',
        line: line(
          'Over C: 7 to 1',
          overC([
            [2, 0, 4],
            [2, 1, 8],
          ]),
          { bpm: 80 },
        ),
      },
      {
        question: 'What makes a diminished triad different from a minor one?',
        answer: 'The 5. Diminished lowers it a half step: 1 b3 b5 instead of 1 b3 5.',
        line: line(
          'C minor, then C diminished',
          strums((['min', 'dim'] as const).map((q) => triad('C', q, 0, '4-3-2'))),
          { changes: true },
        ),
      },
      {
        question: 'Of the 1, 4 and 5 chords, which one pulls hardest toward home?',
        answer: 'The 5, because it holds the 7, a half step under home.',
        line: line('5 to 1 in G', strums(['D', 'G'].map(open)), { tonic: 'G', changes: true, chart: '5 1' }),
      },
    ],
  },

  '1.7': {
    cards: [
      {
        title: 'Four bars at a time',
        text: 'Look before you play: the key, the lowest and highest notes, and the bars that come back. In this line bar 3 is bar 1 again, so there are three bars to learn, not four. Play each one slowly until it is easy.',
        line: inG('Four bars in G', [BARS.one, BARS.two, BARS.one, BARS.four], 108),
      },
      {
        title: 'Play over the bar line',
        text: 'Pieces break where two bars meet. So when you practice a bar, always go on to the first note of the next one. When two bars are easy, join them, then all four. Today you take the study four bars at a time.',
        line: inG('Bar 2, and on to the first note of bar 3', [BARS.two, [BARS.one[0]]], 80),
      },
      {
        title: 'Slow, then a little faster',
        text: 'Choose a tempo where nothing goes wrong, then go up a little. When one bar trips you, don’t start again from the top. Loop it from one bar before, so you practice the way in as well.',
        line: inG('Bar 4 is the busy one: loop bars 3 and 4', [BARS.one, BARS.four], 80),
      },
    ],
    question: {
      question: 'Bar 7 trips you every time. What do you practice?',
      answer: 'Bars 6 to 8, slowly: the way in, the hard bar and the way out. Then the whole line again.',
    },
    recall: [
      {
        question: 'You are practicing one bar. Where do you stop?',
        answer: 'On the first note of the next bar, so you learn the join too.',
        line: inG('Bar 2, and on to the first note of bar 3', [BARS.two, [BARS.one[0]]], 80),
      },
      {
        question: 'What do you look for before you play a new piece?',
        answer: 'The key, the lowest and highest notes, and the bars that come back.',
      },
      {
        question: 'When do you turn the tempo up?',
        answer: 'When nothing goes wrong at this one. Then only a little.',
      },
    ],
  },
} satisfies Record<string, Lesson>
