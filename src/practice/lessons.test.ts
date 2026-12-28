import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { pentatonicBoxes, placeInWindow, scalePositions } from '../theory/caged'
import { chord } from '../theory/chords'
import { midiAt, TUNINGS } from '../theory/fretboard'
import { degreeBetween } from '../theory/intervals'
import { signatureOf } from '../theory/keys'
import { PROGRESSIONS } from '../theory/progressions'
import { chordsInScale, scale, SCALES } from '../theory/scales'
import { STRING_SETS, triads } from '../theory/triads'
import { UNITS, type UnitId } from './course'
import { shell, stepsOf, type Line } from './lesson-lines'
import { lessonOf, recallOf } from './lessons'

const LESSONS = UNITS.map((u) => ({ id: u.id, lesson: lessonOf(u.id) }))
const words = (text: string) => text.split(/\s+/).filter(Boolean).length
const linesOf = (id: UnitId): Line[] => {
  const { cards, question, recall } = lessonOf(id)
  return [...cards, question, ...recall].flatMap((x) => (x.line ? [x.line] : []))
}
const textOf = (id: UnitId) => {
  const { cards, question, recall } = lessonOf(id)
  return [
    ...cards.flatMap((c) => [c.title, c.text]),
    ...[question, ...recall].flatMap((q) => [q.question, q.answer]),
  ].join('\n')
}
/** The note at a place in standard tuning, as a pitch class number. */
const at = (string: number, fret: number) => midiAt(TUNINGS.standard, string, fret) % 12
const is = (string: number, fret: number, note: string) => at(string, fret) === Note.chroma(note)
/** Same letter an octave up, `frets` higher and two strings over. */
const octave = (string: number, frets: number) =>
  midiAt(TUNINGS.standard, string - 2, frets) - midiAt(TUNINGS.standard, string, 0) === 12
const frets = (l: { fret: number }[]) => l.map((n) => n.fret)

describe('every lesson', () => {
  it.each(LESSONS)('$id has 3 to 5 cards, the last a question, and three recall questions', ({ lesson }) => {
    expect(lesson.cards.length + 1).toBeGreaterThanOrEqual(3)
    expect(lesson.cards.length + 1).toBeLessThanOrEqual(5)
    expect(lesson.recall).toHaveLength(3)
    for (const c of lesson.cards) {
      expect(c.title.length).toBeGreaterThan(3)
      expect(words(c.text)).toBeGreaterThan(15)
      expect(words(c.text)).toBeLessThanOrEqual(45)
    }
    for (const q of [lesson.question, ...lesson.recall]) {
      expect(q.question.endsWith('?')).toBe(true)
      expect(q.answer).toMatch(/[.]$/)
      expect(words(q.question + ' ' + q.answer)).toBeLessThanOrEqual(45)
    }
    const all = [lesson.question, ...lesson.recall].map((q) => q.question)
    expect(new Set(all).size).toBe(4)
  })

  it.each(LESSONS)('$id reads and plays in about 60 to 90 seconds', ({ lesson }) => {
    const text = lesson.cards.map((c) => c.text).join(' ') + lesson.question.question + lesson.question.answer
    // 200 words a minute, and half of each line heard before he reads on.
    const sound = [...lesson.cards, lesson.question].reduce(
      (s, { line }) => s + (line ? (stepsOf(line) * 60) / line.bpm / line.perBeat / 2 : 0),
      0,
    )
    const seconds = (words(text) * 60) / 200 + sound
    expect(seconds).toBeGreaterThan(45)
    expect(seconds).toBeLessThan(90)
  })

  it('something is heard or seen in every lesson, and no line runs long', () => {
    for (const { id, lesson } of LESSONS) {
      expect(lesson.cards.filter((c) => c.line).length, id).toBeGreaterThanOrEqual(2)
      for (const l of linesOf(id)) {
        expect(l.notes.length, `${id} ${l.label}`).toBeGreaterThan(0)
        expect((stepsOf(l) * 60) / l.bpm / l.perBeat, `${id} ${l.label}`).toBeLessThanOrEqual(9)
      }
    }
  })

  it('every note on every neck is where it says it is, spelled right', () => {
    for (const { id } of LESSONS)
      for (const l of linesOf(id))
        for (const n of l.notes.filter((x) => !x.tech.includes('mute'))) {
          expect(is(n.string, n.fret, n.note), `${id} ${l.label}: ${n.note}`).toBe(true)
          expect(n.midi).toBe(midiAt(TUNINGS.standard, n.string, n.fret))
        }
  })

  it('names no player, song or school, and no streaks', () => {
    for (const { id } of LESSONS)
      expect(textOf(id)).not.toMatch(
        /\b(mayer|tomo|fujita|hendrix|vaughan|king|clapton|berklee|juilliard|streak)\b|!/i,
      )
  })

  it('a chart has a bar for every cue, and its line divides into its bars', () => {
    for (const { id } of LESSONS)
      for (const l of linesOf(id).filter((x) => x.chart)) {
        const bars = l.chart!.split(' ').length
        expect(stepsOf(l) % bars, `${id} ${l.label}`).toBe(0)
        if (l.cues) expect(l.cues).toHaveLength(bars)
      }
  })
})

it('two units taking turns by day still ask all three of their questions', () => {
  for (const first of [0, 1]) {
    const asked = [0, 2, 4].map((d) => recallOf('1.1', 20_000 + first + d).question)
    expect(new Set(asked).size).toBe(3)
  }
})

// What the cards say, against the engine: [the words on a card, whether they are true].
const CLAIMS: Record<UnitId, [string, () => boolean][]> = {
  '1.1': [
    [
      'B to C and E to F are one fret apart',
      () =>
        ['C', 'D', 'E', 'F', 'G', 'A', 'B'].every((n, i, all) => {
          const gap = (Note.chroma(all[(i + 1) % 7]!)! - Note.chroma(n)! + 12) % 12
          return gap === (n === 'B' || n === 'E' ? 1 : 2)
        }),
    ],
    ['two strings over and two frets up', () => octave(6, 2) && octave(5, 2)],
    ['From strings 4 and 3, go three frets up', () => octave(4, 3) && octave(3, 3)],
    [
      'strings 3 and 2 are tuned one fret closer than the rest',
      () => {
        const open = [6, 5, 4, 3, 2, 1].map((s) => midiAt(TUNINGS.standard, s, 0))
        return open.slice(1).every((m, i) => m - open[i]! === (i === 3 ? 4 : 5))
      },
    ],
    ['Bb is one fret above A: fret 6', () => is(6, 5, 'A') && is(6, 6, 'Bb')],
    ['string 4, fret 8', () => is(4, 8, 'Bb')],
    ['E on string 5 is fret 7, so Eb is fret 6', () => is(5, 7, 'E') && is(5, 6, 'Eb')],
    ['string 3, fret 8', () => is(3, 8, 'Eb')],
    ['Ab, at fret 4', () => is(6, 4, 'Ab') && is(6, 4, 'G#')],
    ['String 2, fret 3', () => is(4, 0, 'D') && is(2, 3, 'D')],
  ],
  '1.2': [
    [
      'C E G',
      () =>
        chord('C', 'maj')
          .notes.map((n) => n.note)
          .join(' ') === 'C E G',
    ],
    [
      'minor, 1 b3 5',
      () =>
        chord('C', 'min')
          .notes.map((n) => n.degree)
          .join(' ') === '1 b3 5',
    ],
    [
      'diminished, 1 b3 b5',
      () =>
        chord('C', 'dim')
          .notes.map((n) => n.degree)
          .join(' ') === '1 b3 b5',
    ],
    [
      'Root position puts the 5 on top, 1st inversion the 1, 2nd inversion the 3',
      () =>
        ([0, 1, 2] as const).every(
          (i) => triads('C', 'maj', i, '3-2-1')[0]![2]!.degree === ['5', '1', '3'][i],
        ),
    ],
    [
      'G A B C',
      () => {
        const l = lessonOf('1.2').cards[2]!.line!
        const top = [0, 1, 2, 3].map(
          (b) => l.notes.filter((n) => n.at === b * 8).sort((a, c) => c.midi - a.midi)[0]!,
        )
        return (
          top.map((n) => n.note).join(' ') === 'G A B C' &&
          top.every((n, i) => !i || n.midi > top[i - 1]!.midi)
        )
      },
    ],
    [
      'the 1, 4 and 5 are major, the 2, 3 and 6 minor, the 7 diminished',
      () =>
        chordsInScale('C', 'major')
          .map((c) => c.degree + c.quality)
          .join(' ') === '1maj 2min 3min 4maj 5maj 6min 7dim',
    ],
    [
      '6-5-4, 5-4-3, 4-3-2 or 3-2-1',
      () => Object.keys(STRING_SETS).sort().join() === '3-2-1,4-3-2,5-4-3,6-5-4',
    ],
    [
      '3 5 1',
      () =>
        triads('C', 'maj', 1, '3-2-1')[0]!
          .map((n) => n.degree)
          .join(' ') === '3 5 1',
    ],
    [
      '5 1 3, low to high',
      () =>
        triads('C', 'maj', 2, '3-2-1')[0]!
          .map((n) => n.degree)
          .join(' ') === '5 1 3',
    ],
  ],
  '1.3': [
    [
      'two frets, two, one, two, two, two, one',
      () => {
        const l = lessonOf('1.3').cards[0]!.line!.notes
        const gaps = l.slice(1).map((n, i) => n.fret - l[i]!.fret)
        return new Set(l.map((n) => n.string)).size === 1 && gaps.join() === '2,2,1,2,2,2,1'
      },
    ],
    ['Two sharps: D major', () => signatureOf('D').join() === 'F#,C#'],
    ['One flat, Bb: F major', () => signatureOf('F').join() === 'Bb'],
    [
      'five positions, one around each open chord shape: C A G E D',
      () => new Set(scalePositions('G', 'major').map((p) => p.letter)).size === 5,
    ],
    [
      'five frets wide',
      () =>
        scalePositions('G', 'major').every(
          (p) => Math.max(...frets(p.notes)) - Math.min(...frets(p.notes)) <= 4,
        ),
    ],
    [
      'Between 3 and 4, and between 7 and 1',
      () => {
        const s = [...scale('C', 'major').map((n) => Note.chroma(n.note)!), 12]
        return s.flatMap((c, i) => (i && c - s[i - 1]! === 1 ? [i] : [])).join() === '3,7'
      },
    ],
    ['Three: F#, C# and G#', () => signatureOf('A').join() === 'F#,C#,G#'],
    ['The flat is Bb, its 4', () => scale('F', 'major')[3]!.note === 'Bb'],
    ['the 7 of G is F#', () => signatureOf('G').join() === 'F#' && scale('G', 'major')[6]!.note === 'F#'],
  ],
  '1.4': [
    ['two to a beat', () => lessonOf('1.4').cards[0]!.line!.notes.filter((n) => n.at >= 12).length === 2],
    [
      '16th notes go four to a beat',
      // Down on the number and the “and”: the even 16ths.
      () => lessonOf('1.4').recall[2].line!.notes.filter((n) => n.at >= 4 && n.at < 8).length === 4,
    ],
    [
      'A half note lasts two beats, a quarter one',
      () => {
        const [half, quarter] = lessonOf('1.4').cards[0]!.line!.notes
        return half!.dur === 8 && quarter!.dur === 4
      },
    ],
    [
      'an 8th rest starts the bar, so your first hit is on the “and”, and beat 3 is a quarter rest',
      () => {
        const { notes } = lessonOf('1.4').cards[2]!.line!
        return notes[0]!.at === 2 && !notes.some((n) => n.at < 12 && n.at + n.dur > 8)
      },
    ],
    [
      'strumming hand',
      // Its last beat is a rest, and still counted.
      () => stepsOf(lessonOf('1.4').recall[1].line!) === 16,
    ],
  ],
  '1.5': [
    [
      'open string 5, A, is on the second, and open string 6 hangs under the third',
      // Steps under the bottom line, written: E4 is 0, the first ledger line (C4) 2, the second (A3) 4, the third (F3) 6.
      () => {
        const under = (letter: string) => 'EDCBAGF'.indexOf(letter)
        const [six, five] = lessonOf('1.5').cards[1]!.line!.notes
        return five!.note === 'A' && under('A') === 4 && six!.note === 'E' && six!.midi < five!.midi
      },
    ],
    [
      'The lines are E G B D F, bottom to top',
      () => {
        const l = lessonOf('1.5').cards[0]!.line!.notes
        return [0, 2, 4, 6, 8].map((i) => l[i]!.note).join(' ') === 'E G B D F'
      },
    ],
    [
      'F A C E',
      () => {
        const l = lessonOf('1.5').cards[0]!.line!.notes
        return [1, 3, 5, 7].map((i) => l[i]!.note).join(' ') === 'F A C E'
      },
    ],
    // The bottom line is written E4: it sounds E3, an octave down.
    ['The bottom line, E, is string 4 at fret 2', () => midiAt(TUNINGS.standard, 4, 2) === Note.midi('E3')],
    ['frets 1 to 4', () => placeInWindow(scale('G', 'major'), 0, 4).every((n) => n.fret >= 0 && n.fret <= 4)],
    ['on string 4 it moves from fret 3 to fret 4', () => is(4, 3, 'F') && is(4, 4, 'F#')],
    ['C: string 2, fret 1', () => midiAt(TUNINGS.standard, 2, 1) === Note.midi('C4')],
    ['B: string 2, open', () => midiAt(TUNINGS.standard, 2, 0) === Note.midi('B3')],
    ['Every F becomes F#', () => signatureOf('G').join() === 'F#'],
  ],
  '1.6': [
    [
      'The 7 leans up a half step into 1, and the 4 leans down a half step into 3',
      () => {
        const [one, , three, four, , , seven] = scale('C', 'major').map((n) => Note.chroma(n.note)!)
        return one! + 12 - seven! === 1 && four! - three! === 1
      },
    ],
    ['because it holds the 7', () => chord('D', 'maj').notes.some((n) => degreeBetween('G', n.note) === '7')],
    [
      'Here the 5 walks home: 5 4 3 2 1',
      () =>
        lessonOf('1.6')
          .cards[3]!.line!.notes.filter((n) => n.string < 3)
          .map((n) => n.degree)
          .join(' ') === '5 4 3 2 1',
    ],
    [
      'major, minor, diminished, augmented',
      () => {
        const l = lessonOf('1.6').cards[1]!.line!
        const heard = [0, 1, 2, 3].map((b) =>
          l.notes
            .filter((n) => n.at === b * 8)
            .sort((a, c) => a.midi - c.midi)
            .map((n) => n.degree)
            .join(' '),
        )
        return heard.join('|') === '1 3 5|1 b3 5|1 b3 b5|1 3 #5'
      },
    ],
  ],
  '1.7': [
    [
      'bar 3 is bar 1 again',
      () => {
        const l = lessonOf('1.7').cards[0]!.line!.notes
        const bar = (b: number) =>
          l.filter((n) => Math.floor(n.at / 16) === b).map((n) => [n.midi, n.at % 16, n.dur])
        return JSON.stringify(bar(0)) === JSON.stringify(bar(2)) && bar(0).length > 0
      },
    ],
  ],
  '2.1': [
    ['1 b3 4 5 b7', () => SCALES['minor-pentatonic'].formula.join(' ') === '1 b3 4 5 b7'],
    [
      'The upper notes of one box are the lower notes of the next',
      () => {
        const all = pentatonicBoxes('A', 'minor')
        const [one, two] = [1, 2].map((n) => all.find((b) => b.number === n)!.notes)
        return [6, 5, 4, 3, 2, 1].every((s) => {
          const on = (box: typeof one) => frets(box!.filter((n) => n.string === s))
          return Math.max(...on(one)) === Math.min(...on(two))
        })
      },
    ],
    [
      'down three frets',
      () => {
        const minor = pentatonicBoxes('A', 'minor').find((b) => b.number === 1)!.notes
        const major = lessonOf('2.1').cards[2]!.line!.notes
        const moved = minor.map((n) => `${n.string}:${n.fret - 3}`)
        return major.every((n) => moved.includes(`${n.string}:${n.fret}`))
      },
    ],
    [
      'A major pentatonic: 1 2 3 5 6',
      () => {
        const l = lessonOf('2.1').cards[2]!.line!.notes
        return [...new Set(l.map((n) => n.degree))].sort().join(' ') === '1 2 3 5 6'
      },
    ],
    [
      'minor starts at fret 5 and major at fret 2',
      () => {
        const low = (l: { fret: number }[]) => Math.min(...frets(l))
        return (
          low(lessonOf('2.1').cards[0]!.line!.notes) === 5 && low(lessonOf('2.1').cards[2]!.line!.notes) === 2
        )
      },
    ],
    ['under your little finger on string 6', () => is(6, 5, 'A')],
    [
      'Box 2, frets 7 to 10',
      () => {
        const two = frets(pentatonicBoxes('A', 'minor').find((b) => b.number === 2)!.notes)
        return Math.min(...two) === 7 && Math.max(...two) === 10
      },
    ],
  ],
  '2.2': [
    ['In A minor that is F7', () => degreeBetween('A', 'F') === 'b6'],
    [
      'Bars 2, 5, 6 and 10',
      () =>
        PROGRESSIONS.find((p) => p.name === '12-bar blues')!
          .text.split(' ')
          .flatMap((c, i) => (c === '47' ? [i + 1] : []))
          .join() === '2,5,6,10',
    ],
    [
      'bar 9 is the b6 and bar 10 the 5',
      () => {
        const p = PROGRESSIONS.find((x) => x.name === '12-bar blues')!
        const bars = 'minor' in p ? p.minor.split(' ') : []
        return bars[8] === 'b67' && bars[9] === '57'
      },
    ],
    [
      'The 5: E7 in A',
      () =>
        PROGRESSIONS.find((p) => p.name === '12-bar blues')!.text.split(' ')[8] === '57' &&
        degreeBetween('A', 'E') === '5',
    ],
  ],
  '2.3': [
    ['a half step above the chord’s own b7', () => at(1, 9) - at(1, 8) === 1],
    ['C is the b3 of A7', () => degreeBetween('A', 'C') === 'b3'],
    ['the chord’s own 3, C#', () => chord('A', '7').notes.find((n) => n.degree === '3')!.note === 'C#'],
    ['C is also the b7 of D7', () => chord('D', '7').notes.find((n) => n.degree === 'b7')!.note === 'C'],
    ['Over D7 it is the major 7', () => degreeBetween('D', 'C#') === '7'],
    ['up a half step to D, the 1', () => Note.chroma('D')! - Note.chroma('C#')! === 1],
    [
      'From G, the b3, up to G#, the 3',
      () => degreeBetween('E', 'G') === 'b3' && chord('E', '7').notes[1]!.note === 'G#',
    ],
  ],
  '2.4': [
    ['two frets up', () => lessonOf('2.4').cards[0]!.line!.notes.some((n) => n.bend === 2)],
    [
      'A half-step bend aims one fret up, a whole step two, a step and a half three',
      () =>
        lessonOf('2.4')
          .cards[1]!.line!.notes.map((n) => n.bend)
          .join() === '1,2,3',
    ],
  ],
  '2.5': [
    // A bar of shuffle has three steps a beat.
    ['the idea waits for beat 2', () => lessonOf('2.5').cards[2]!.line!.notes[0]!.at === 3],
    [
      'a 3 over the 1 becomes a b3 over the 4',
      () => {
        const l = lessonOf('2.5').cards[3]!.line!.notes.filter((n) => n.string < 5)
        const bar = (b: number) => l.filter((n) => Math.floor(n.at / 12) === b)
        const [a, b] = [bar(0), bar(1)]
        return (
          a.length === b.length &&
          a.every(
            (n, i) =>
              n.at + 12 === b[i]!.at && (n.degree === '3' ? b[i]!.degree === 'b3' : n.midi === b[i]!.midi),
          ) &&
          a.some((n) => n.degree === '3')
        )
      },
    ],
  ],
  '2.6': [
    [
      'On strings 5-4-3, frets 5 4 5 become 7 6 7',
      () => frets(shell('D', '7')).join() === '5,4,5' && frets(shell('E', '7')).join() === '7,6,7',
    ],
    [
      'C# becomes C and G becomes F#',
      () => {
        const [a, d] = [shell('A', '7'), shell('D', '7')]
        const top = (s: typeof a, string: number) => s.find((n) => n.string === string)!
        return (
          top(a, 3).note === 'C#' &&
          top(d, 3).note === 'C' &&
          top(a, 4).note === 'G' &&
          top(d, 4).note === 'F#' &&
          top(a, 3).fret - top(d, 3).fret === 1 &&
          top(a, 4).fret - top(d, 4).fret === 1
        )
      },
    ],
    [
      'Slide the D7 shape up two frets and it is E7',
      () => {
        const [d, e] = [shell('D', '7'), shell('E', '7')]
        return e.every((n, i) => n.fret === d[i]!.fret + 2 && n.string === d[i]!.string)
      },
    ],
  ],
  '2.7': [
    [
      'String 3, fret 5. It is the same pitch as string 2, fret 1',
      () => is(3, 5, 'C') && midiAt(TUNINGS.standard, 3, 5) === midiAt(TUNINGS.standard, 2, 1),
    ],
    [
      'For B, the middle line, reach back to string 3, fret 4',
      () => midiAt(TUNINGS.standard, 3, 4) === Note.midi('B3'),
    ],
    [
      'the top space, E, is string 2, fret 5',
      () =>
        midiAt(TUNINGS.standard, 2, 5) === Note.midi('E4') &&
        midiAt(TUNINGS.standard, 1, 0) === Note.midi('E4'),
    ],
    [
      'the long note takes two parts, the short one takes one',
      () => {
        const l = lessonOf('2.7').cards[0]!.line!
        return l.perBeat === 3 && l.notes[1]!.dur === 2 && l.notes[2]!.dur === 1
      },
    ],
  ],
}

describe.each(UNITS.map((u) => u.id))('%s says what the engine says', (id) => {
  it.each(CLAIMS[id])('%s', (phrase, holds) => {
    expect(textOf(id)).toContain(phrase)
    expect(holds()).toBe(true)
  })
})
