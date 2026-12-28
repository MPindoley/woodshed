// Level 2's lessons, all in A (lessons.test.ts checks what they claim against the theory engine).
import { pentatonicBoxes } from '../theory/caged'
import { PROGRESSIONS } from '../theory/progressions'
import { joinedBoxes, positionRun } from '../theory/runs'
import type { FretNote } from '../theory/types'
import {
  inChord,
  line,
  rhythm,
  run,
  shell,
  shells,
  spot,
  strums,
  together,
  tune,
  type Lesson,
  type Line,
} from './lesson-lines'

type Step = Parameters<typeof tune>[2][number]
const inA = (notes: readonly Step[], from = 0) => tune('A', 'minor-pentatonic', notes, from)
const blues = (label: string, notes: Line['notes'], rest: Partial<Line> = {}) =>
  line(label, notes, { tonic: 'A', scale: 'minor-pentatonic', ...rest })

/** A box, low to high, at its lowest place on the neck. */
const box = (kind: 'minor' | 'major', number: number) =>
  pentatonicBoxes('A', kind)
    .find((b) => b.number === number)!
    .notes.sort((a, b) => a.midi - b.midi)

const box1 = box('minor', 1)
// The shape of box 1, three frets lower: up from A to A, touching the F# under it first.
const lower = box('major', 5)
const majorBox = run([lower[1]!, ...lower.slice(0, 12)])

/** The 12 bars with neither the quick 4 nor the turnaround. */
const PLAIN = '17 17 17 17 47 47 17 17 57 47 17 17'
const FORM = PROGRESSIONS.find((p) => p.name === '12-bar blues')!
const form = (label: string, chart: string, rest: Partial<Line> = {}) =>
  blues(label, shells(chart, 'A'), { changes: true, chart, bpm: 92, ...rest })

const A7 = shell('A', '7')
const D7 = shell('D', '7')
const E7 = shell('E', '7')
/** A shell with notes over it, [note, steps] in turn, each named by its place in the chord. */
const over = (chord: FretNote[], melody: [FretNote, number][], at = 0) => {
  const root = chord[0]!.note
  let t = at
  const top = melody.flatMap(([n, dur]) => {
    t += dur
    return together([inChord(n, root, '7')], t - dur, dur)
  })
  return [...together(chord, at, t - at), ...top]
}
const C = spot(1, 8)
const CS = spot(1, 9, 'A')
const D = spot(1, 10)

// The phrase of unit 2.5 (original), a bar of shuffle: it waits for beat 2.
const IDEA: Step[] = [
  [0, 0, 3],
  [2, 5, 2],
  [2, 8, 1],
  [1, 5, 6],
]
const ANSWER: Step[] = [
  [1, 8, 2],
  [1, 5, 1],
  [2, 8, 2],
  [2, 5, 1],
  [3, 7, 2],
  [3, 5, 1],
  [4, 7, 3],
]
/** The same idea over the 1 and over the 4: only its first note moves. */
const fitted = (third: number): Step[] => [
  [3, third, 2],
  [2, 5, 1],
  [1, 5, 3],
  [2, 5, 6],
]

/** One bar of the shuffle on a chord: long, short, on every beat. */
const shuffle = (chord: FretNote[], at: number) =>
  [0, 3, 6, 9].flatMap((b) => [...together(chord, at + b, 2), ...together(chord, at + b + 2, 1)])

export const LEVEL_2 = {
  '2.1': {
    cards: [
      {
        title: 'Box 1, from the root',
        text: 'The minor pentatonic has five notes: 1 b3 4 5 b7. In A: A C D E G. Box 1 starts on the 1, at string 6, fret 5, two notes on every string. You may know it well. Today you learn the ways out.',
        line: blues('A minor pentatonic, box 1', run(box1), { bpm: 100 }),
      },
      {
        title: 'Boxes share an edge',
        text: 'The upper notes of one box are the lower notes of the next. So go up box 1, move across on string 1, and come down box 2. Five boxes later you are in box 1 again, twelve frets higher.',
        line: blues('Up box 1, across, and down box 2', run(joinedBoxes('A').slice(0, 24)), { bpm: 112 }),
      },
      {
        title: 'Three frets lower: major',
        text: 'Move the box 1 shape down three frets, keep A as home, and you have A major pentatonic: 1 2 3 5 6. In A, minor starts at fret 5 and major at fret 2, with the 1 under your little finger on string 6.',
        line: line('A major pentatonic in the box 1 shape', majorBox, {
          tonic: 'A',
          scale: 'major-pentatonic',
          bpm: 100,
        }),
      },
      {
        title: 'Break up the ladder',
        text: 'Straight up and down sounds like an exercise. Play three notes, then three more from one note higher, and it starts to sound like a solo. Your drill takes the boxes straight, in threes and in fours, a shape a day.',
        line: blues('Box 1 in groups of three', positionRun(box1, 'A', 'threes').slice(0, 16), { bpm: 100 }),
      },
    ],
    question: {
      question: 'In A, box 1 ends on string 1 at fret 8. Which box starts there, and on which frets is it?',
      answer: 'Box 2, frets 7 to 10. Box 1’s upper edge is its lower edge.',
      line: blues('A minor pentatonic, box 2', run(box('minor', 2)), { bpm: 100 }),
    },
    recall: [
      {
        question: 'How do you turn minor pentatonic box 1 into major, with the same 1?',
        answer: 'Move the shape down three frets and keep hearing the same note as home.',
        line: line('A major pentatonic in the box 1 shape', majorBox, {
          tonic: 'A',
          scale: 'major-pentatonic',
          bpm: 100,
        }),
      },
      {
        question: 'Which five degrees make the minor pentatonic?',
        answer: '1 b3 4 5 b7: the minor scale without its 2 and its b6.',
        line: blues('A minor pentatonic, box 1', run(box1), { bpm: 100 }),
      },
      {
        question: 'What do two boxes side by side have in common?',
        answer: 'An edge: the upper notes of one are the lower notes of the next, on every string.',
        line: blues('Up box 1, across, and down box 2', run(joinedBoxes('A').slice(0, 24)), { bpm: 112 }),
      },
    ],
  },

  '2.2': {
    cards: [
      {
        title: 'Twelve bars, three lines',
        text: 'Three lines of four bars. Line 1 stays home on the 1. Line 2 goes to the 4 and comes back. Line 3 starts on the 5, the tension, and steps down through the 4 to home. Follow it: one strum is one bar.',
        line: form('The 12 bars in A', PLAIN),
      },
      {
        title: 'Two small changes',
        text: 'Many blues add two things. The quick 4: bar 2 goes to the 4 and straight back. The turnaround: bar 12 goes to the 5, which pulls you round to bar 1. Listen for both.',
        line: form('With a quick 4 and a turnaround', FORM.text, {
          cues: ['', 'quick 4', '', '', '', '', '', '', '', '', '', 'turnaround'],
        }),
      },
      {
        title: 'The minor blues',
        text: 'Make the 1 and the 4 minor and the form stays the same until the last line. There bar 9 is the b6 and bar 10 the 5. The b6 sits a half step above the 5 and leans down into it.',
        line: form('A minor blues', FORM.minor),
      },
      {
        title: 'When the band stops',
        text: 'Today the band drops out for bars 5 to 8. Keep playing and count each bar: two on the 4, two on the 1. When the band comes back you are on beat 1 of bar 9, on the 5, together.',
        line: blues('Bars 5 to 9', shells('47 47 17 17 57', 'A', 8), {
          changes: true,
          chart: '47 47 17 17 57',
          cues: ['bar 5: you', 'bar 6: you', 'bar 7: you', 'bar 8: you', 'bar 9: the band'],
          click: true,
          bpm: 92,
        }),
      },
    ],
    question: {
      question: 'The band comes back in on bar 9. Which chord do you land on?',
      answer: 'The 5: E7 in A. Then the 4 in bar 10, and home.',
      line: blues('Bars 9 to 12', shells('57 47 17 57', 'A'), {
        changes: true,
        chart: '57 47 17 57',
        bpm: 70,
      }),
    },
    recall: [
      {
        question: 'In a 12-bar blues with a quick 4, which bars are on the 4 chord?',
        answer: 'Bars 2, 5, 6 and 10.',
        line: form('With a quick 4 and a turnaround', FORM.text),
      },
      {
        question: 'What does the turnaround do?',
        answer: 'It puts the 5 in bar 12, so the form pulls back round to bar 1.',
        line: blues('Bars 11 and 12, then bar 1', shells('17 57 17', 'A', 8), {
          changes: true,
          chart: '17 57 17',
          cues: ['bar 11', 'bar 12', 'bar 1'],
        }),
      },
      {
        question: 'In the last line of a minor blues, which chord comes just before the 5?',
        answer: 'The b6, a half step above it. In A minor that is F7, then E7.',
        line: blues('Bars 9 to 11 in A minor', shells('b67 57 1-7', 'A', 8), {
          changes: true,
          chart: 'b67 57 1-7',
          cues: ['bar 9', 'bar 10', 'bar 11'],
        }),
      },
    ],
  },

  '2.3': {
    cards: [
      {
        title: 'One note, two chords',
        text: 'Hear one note, C, over two chords: A7, then D7. The note stays put, but its job changes. Over A7 it rubs. Over D7 it rests.',
        line: blues('C over A7, then over D7', [...over(A7, [[C, 16]]), ...over(D7, [[C, 16]], 16)], {
          changes: true,
          chart: '17 47',
          bpm: 80,
        }),
      },
      {
        title: 'Why it rubs, why it rests',
        text: 'C is the b3 of A7, and it rubs against the chord’s own 3, C#. That rub is the sound of the blues. C is also the b7 of D7, one of the chord’s own notes, so there it rests.',
        line: blues(
          'C against A7’s C#, then inside D7',
          [...together(A7, 0, 8), ...over(A7, [[C, 8]], 8), ...over(D7, [[C, 16]], 16)],
          { changes: true, chart: '17 47', bpm: 80 },
        ),
      },
      {
        title: 'The other way round',
        text: 'C# is A7’s own 3, sweet and settled. Over D7 it is the major 7, a half step above the chord’s own C. Hold it there and it sounds like a mistake.',
        line: blues('C# over A7, then over D7', [...over(A7, [[CS, 16]]), ...over(D7, [[CS, 16]], 16)], {
          changes: true,
          chart: '17 47',
          bpm: 80,
        }),
      },
      {
        title: 'So: slide, then stay',
        text: 'Over the 1 chord, slide C up into C#. When the 4 chord comes, go back to C and stay on it. That is today’s solo card: the 3 over the 1, the b3 over the 4.',
        line: blues(
          'C slides to C# over A7, then C over D7',
          [
            ...over(A7, [
              [C, 2],
              [CS, 14],
            ]),
            ...over(D7, [[C, 16]], 16),
          ],
          { changes: true, chart: '17 47', bpm: 80 },
        ),
      },
    ],
    question: {
      question: 'The band moves to D7 and you are on C#. Where do you go?',
      answer: 'Down a half step to C, the b7, or up a half step to D, the 1. Both are D7’s own notes.',
      line: blues(
        'Over D7: C# to C, then C# to D',
        [
          ...over(D7, [
            [CS, 4],
            [C, 12],
          ]),
          ...over(
            D7,
            [
              [CS, 4],
              [D, 12],
            ],
            16,
          ),
        ],
        { changes: true, bpm: 80 },
      ),
    },
    recall: [
      {
        question: 'In A, what is C over D7?',
        answer: 'The b7, one of the chord’s own notes.',
        line: blues('C over D7', over(D7, [[C, 16]]), { changes: true, bpm: 80 }),
      },
      {
        question: 'Over which chord of the blues does the key’s 3 sound wrong when you hold it?',
        answer: 'The 4. There it is the major 7, a half step above the chord’s own b7.',
        line: blues('C# over D7', over(D7, [[CS, 16]]), { changes: true, bpm: 80 }),
      },
      {
        question: 'Now the blues is in E. Which slide goes from minor to major over E7?',
        answer: 'From G, the b3, up to G#, the 3.',
        line: line(
          'G slides to G# over E7',
          over(E7, [
            [spot(2, 8, 'E', 'minor-pentatonic'), 2],
            [spot(2, 9, 'E'), 14],
          ]),
          { tonic: 'E', changes: true, bpm: 80 },
        ),
      },
    ],
  },

  '2.4': {
    cards: [
      {
        title: 'A bend has a target',
        text: 'Fret 9 on string 3 is where you are going. Hear it first. Then hold fret 7 and push the string until it sounds the same: two frets up. Put three fingers on the string and push with all of them.',
        line: blues(
          'Fret 9, then fret 7 bent up to it',
          inA([
            [3, 9, 6],
            [3, 7, 10, ['bend'], 2],
          ]),
          { show: 'tab', bpm: 80 },
        ),
      },
      {
        title: 'Three sizes',
        text: 'A half-step bend aims one fret up, a whole step two, a step and a half three. Same finger, same fret, more push. Before each bend, hear the target in your head or play it. The meter shows how close you land.',
        line: blues(
          'Fret 7 bent a half step, a whole step, a step and a half',
          inA([
            [3, 7, 8, ['bend'], 1],
            [3, 7, 8, ['bend'], 2],
            [3, 7, 8, ['bend'], 3],
          ]),
          { show: 'tab', bpm: 80 },
        ),
      },
      {
        title: 'Let it down, too',
        text: 'Here the note goes up and comes back: bend and release. Now leave out the way up: bend before you pick, without a sound, then pick and let it fall. That is a pre-bend, and all you hear is the fall.',
        line: blues('Bend up two frets, and release', inA([[3, 7, 12, ['bend', 'release'], 2]]), {
          show: 'tab',
          bpm: 70,
        }),
      },
      {
        title: 'Shake it from the wrist',
        text: 'Vibrato is a small bend and release, over and over. Keep the finger firm and turn the wrist, as if turning a door key. Start wide and slow, and come back to the note itself every time, so it stays in tune.',
        line: blues('A held A with a wide, slow vibrato', inA([[4, 7, 12, ['vibrato']]]), {
          show: 'tab',
          bpm: 70,
        }),
      },
    ],
    question: {
      question: 'How do you check a whole-step bend on string 3, fret 7, with your ears alone?',
      answer: 'Play fret 9 first: that is the pitch to reach. Then bend, and compare.',
      line: blues(
        'Fret 9, then fret 7 bent up to it',
        inA([
          [3, 9, 6],
          [3, 7, 10, ['bend'], 2],
        ]),
        { show: 'tab', bpm: 80 },
      ),
    },
    recall: [
      {
        question: 'You bend fret 7 a step and a half. Which fret’s pitch are you aiming at?',
        answer: 'Fret 10, three frets up on the same string.',
        line: blues(
          'Fret 10, then fret 7 bent up to it',
          inA([
            [3, 10, 6],
            [3, 7, 10, ['bend'], 3],
          ]),
          { show: 'tab', bpm: 80 },
        ),
      },
      {
        question: 'What is a pre-bend?',
        answer: 'You bend before you pick, then pick and let the note fall back to its fret.',
      },
      {
        question: 'Where does vibrato come from, and where does it return to?',
        answer: 'From the wrist, and back to the note itself every time.',
        line: blues('A held A with a wide, slow vibrato', inA([[4, 7, 12, ['vibrato']]]), {
          show: 'tab',
          bpm: 70,
        }),
      },
    ],
  },

  '2.5': {
    cards: [
      {
        title: 'Say it, say it again, answer it',
        text: 'Play something short. Play it again. Then answer it. That is A A B, the way many blues verses are sung, and it builds a solo too: you need one idea, and the listener always knows where they are.',
        line: blues(
          'An idea, the idea again, and an answer',
          [...inA(IDEA), ...inA(IDEA, 12), ...inA(ANSWER, 24)],
          { perBeat: 3, show: 'tab', bpm: 100 },
        ),
      },
      {
        title: 'The map over 12 bars',
        text: 'The idea goes in bars 1 and 2, then again in bars 5 and 6. The answer goes in bars 9 and 10. In the bars between you rest, and the band talks. That is your drill today, with the map on screen.',
        line: form('Who plays when', FORM.text, {
          cues: [
            'idea',
            'idea',
            'rest',
            'rest',
            'again',
            'again',
            'rest',
            'rest',
            'answer',
            'answer',
            'rest',
            'rest',
          ],
        }),
      },
      {
        title: 'Leave room',
        text: 'The silence after a phrase is part of it: it gives the ear time to take it in. Room before it helps too. Here the idea waits for beat 2, and it sounds like someone speaking, not running a scale.',
        line: blues('The idea waits for beat 2', inA(IDEA), {
          perBeat: 3,
          show: 'tab',
          click: true,
          bpm: 80,
        }),
      },
      {
        title: 'The same idea over the 4',
        text: 'When the idea comes back in bar 5, the band is on the 4. Keep the rhythm and the shape, and move one note to fit: a 3 over the 1 becomes a b3 over the 4. It is still the same idea.',
        line: blues(
          'An idea over the 1, then over the 4',
          [
            ...together([spot(6, 5, 'A')], 0, 12),
            ...inA(fitted(6)),
            ...together([spot(5, 5, 'A')], 12, 12),
            ...inA(fitted(5), 12),
          ],
          { perBeat: 3, show: 'tab', chart: '17 47', bpm: 80 },
        ),
      },
    ],
    question: {
      question: 'In bar 5 the chord changes under your idea. What stays, and what may move?',
      answer:
        'The rhythm and the shape stay. One note may move to fit the chord, like the 3 that becomes a b3.',
    },
    recall: [
      {
        question: 'You played the idea in bars 1 and 2. What do you play in bars 3 and 4?',
        answer: 'Nothing, on purpose. The band has the room, and the idea sinks in.',
      },
      {
        question: 'Which bars of the 12 hold the answer?',
        answer: 'Bars 9 and 10, over the 5 and the 4.',
        line: form('Who plays when', FORM.text, {
          cues: [
            'idea',
            'idea',
            'rest',
            'rest',
            'again',
            'again',
            'rest',
            'rest',
            'answer',
            'answer',
            'rest',
            'rest',
          ],
        }),
      },
      {
        question: 'What does A A B stand for?',
        answer: 'An idea, the same idea again, and an answer.',
        line: blues(
          'An idea, the idea again, and an answer',
          [...inA(IDEA), ...inA(IDEA, 12), ...inA(ANSWER, 24)],
          { perBeat: 3, show: 'tab', bpm: 100 },
        ),
      },
    ],
  },

  '2.6': {
    cards: [
      {
        title: 'Three notes are enough',
        text: 'The band fills out the sound, so you need only three notes: the 1, the 3 and the b7. That is a shell. The 3 says major, the b7 makes it a 7th chord. The 5 adds weight, not meaning, so it can go.',
        line: blues('A7 as a shell: each note, then together', [...run(A7, 4, 4), ...together(A7, 12, 12)]),
      },
      {
        title: 'The hand hardly moves',
        text: 'From A7 to D7, C# becomes C and G becomes F#: each falls one fret on its own string. The 3 turns into the b7, and the b7 into the 3. Slide the D7 shape up two frets and it is E7.',
        line: blues('A7, D7, E7, A7', shells('17 47 57 17', 'A', 8), {
          changes: true,
          names: true,
          chart: '17 47 57 17',
        }),
      },
      {
        title: 'The shuffle',
        text: 'Split each beat into three and strum on the first and the last: long, short, long, short. Let go of the frets right after a strum and the chord bounces. Your foot taps the four beats.',
        line: blues('A bar of A7, a bar of D7, in a shuffle', [...shuffle(A7, 0), ...shuffle(D7, 12)], {
          perBeat: 3,
          show: 'tab',
          click: true,
          bpm: 84,
        }),
      },
      {
        title: 'Think one chord ahead',
        text: 'Today: one shell a bar through the 12 bars, then the shuffle. While one chord rings, look at the next. If a shape gets lost, keep strumming in time on muted strings. The band needs your beat more than your chord.',
        line: form('The 12 bars in shells', FORM.text),
      },
    ],
    question: {
      question: 'Which two notes of a shell tell the ear what kind of chord it is?',
      answer: 'The 3 and the b7. In A7 they are C# and G.',
      line: blues(
        'A7: the 3 and the b7, then the shell',
        [...together(A7.slice(1), 0, 8), ...together(A7, 8, 12)],
        { names: true },
      ),
    },
    recall: [
      {
        question: 'Which note of a 7th chord can you leave out first?',
        answer: 'The 5. The 3 and the b7 say what the chord is.',
        line: blues('A7 as a shell, without its 5', strums([A7], 12)),
      },
      {
        question: 'You hold an A7 shell and D7 comes. Where does the C# go?',
        answer: 'Down one fret to C, the b7 of D7.',
        line: blues('A7, then D7', strums([A7, D7]), { changes: true, names: true }),
      },
      {
        question: 'How do you get from a D7 shell to E7?',
        answer: 'Slide the shape up two frets. On strings 5-4-3, frets 5 4 5 become 7 6 7.',
        line: blues('D7, then E7', strums([D7, E7]), { changes: true, names: true }),
      },
    ],
  },

  '2.7': {
    cards: [
      {
        title: 'A shuffle on paper',
        text: 'Each beat splits into three equal parts. In a shuffle the long note takes two parts, the short one takes one. In 12/8 that is written as a quarter and an 8th. A dotted quarter fills the whole beat.',
        line: line(
          'One bar of shuffle in 12/8',
          tune('C', 'major', [
            [3, 5, 3],
            [2, 5, 2],
            [3, 7, 1],
            [3, 5, 3],
            [3, 4, 2],
            [3, 5, 1],
          ]),
          { perBeat: 3, show: 'staff', names: true, click: true, bpm: 60 },
        ),
      },
      {
        title: 'Twelve 8ths, four taps',
        text: '12/8 has twelve 8ths in the bar but four beats: tap four, not twelve. A shuffle may also be written in plain 8ths with the word “swing” on top. You play it the same way: long, short.',
        line: line('Long, short, on every beat', rhythm('x-xx-xx-xx-x'), {
          perBeat: 3,
          show: 'staff',
          click: true,
          bpm: 60,
        }),
      },
      {
        title: 'Reading in fifth position',
        text: 'First finger at fret 5, a finger for each fret up to 8. Here the top space, E, is string 2, fret 5: the same pitch as open string 1. For B, the middle line, reach back to string 3, fret 4.',
        line: line(
          'B to G in fifth position',
          tune('C', 'major', [
            [3, 4, 2],
            [3, 5, 1],
            [3, 7, 2],
            [2, 5, 1],
            [2, 6, 3],
            [2, 8, 3],
          ]),
          { perBeat: 3, show: 'staff', names: true, bpm: 60 },
        ),
      },
      {
        title: 'Rhythm first, then notes',
        text: 'Today you read four new bars. Find the beats first: each long and short is one tap of the foot. Say the rhythm once, long, short, then add the notes. If you slip, meet the line again on the next beat.',
        line: line(
          'Tap, say it, then play it',
          tune('C', 'major', [
            [2, 8, 2],
            [2, 6, 1],
            [2, 5, 3],
            [3, 7, 2],
            [3, 4, 1],
            [3, 5, 3],
          ]),
          { perBeat: 3, show: 'staff', names: true, click: true, bpm: 60 },
        ),
      },
    ],
    question: {
      question: 'In a shuffle, where in the beat does the short note fall?',
      answer: 'On the last third. The long note holds the first two.',
      line: line('Long, short, on every beat', rhythm('x-xx-xx-xx-x'), {
        perBeat: 3,
        show: 'staff',
        click: true,
        bpm: 60,
      }),
    },
    recall: [
      {
        question: 'How many times does your foot tap in a bar of 12/8?',
        answer: 'Four. Each tap holds three 8ths.',
        line: line('Long, short, on every beat', rhythm('x-xx-xx-xx-x'), {
          perBeat: 3,
          show: 'staff',
          click: true,
          bpm: 60,
        }),
      },
      {
        question: 'Where do you play C, the third space, in fifth position?',
        answer: 'String 3, fret 5. It is the same pitch as string 2, fret 1.',
        line: line('C in fifth position', run([spot(3, 5)], 6, 12), {
          perBeat: 3,
          show: 'staff',
          names: true,
        }),
      },
      {
        question: 'You see plain 8ths with the word “swing” on top. How do you play them?',
        answer: 'Long, short: the first takes two thirds of the beat, the second one third.',
      },
    ],
  },
} satisfies Record<string, Lesson>
