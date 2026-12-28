import { describe, expect, it } from 'vitest'
import { parseTab } from '../../theory/licks'
import { keySignature, links, pieces, writtenKey, writtenNotes, type Piece } from './notation'

const tab = (width: number, ...lines: string[]) =>
  [...lines, ...Array<string>(6 - lines.length).fill('')].map((l) => l.padEnd(width * 3, '-')).join('\n')
const words = (bars: Piece[][]) =>
  bars.map((bar) =>
    bar.map((p) => `${p.notes.length ? (p.tied ? '~' : '') : 'r'}${p.dur}${p.dots ? 'd' : ''}`).join(' '),
  )

describe('pieces', () => {
  it('writes notes inside the beat and ties them over it, with a rest before the first', () => {
    expect(words(pieces(parseTab(tab(16, '------5--7--------8'), 'A'), 4))).toEqual(['r8 16 16 ~8 8 ~h'])
  })

  it('writes triplet licks in 12/8', () => {
    expect(words(pieces(parseTab(tab(12, '5--------7-----8--9'), 'A'), 3))).toEqual(['qd q 8 hd'])
  })

  it('fills the last bar with rests, and ties across a bar line', () => {
    expect(words(pieces(parseTab(tab(12, '5'), 'A'), 4))).toEqual(['h ~q rq'])
    const notes = parseTab(tab(18, '------------------------------------------5'), 'A')
    expect(words(pieces(notes, 4))).toEqual(['rh rq r8 8', '~8 r8 rq rh'])
  })

  it('writes a rest where a note ends before the next, only when asked', () => {
    // A quarter on 1, an 8th behind an 8th rest on 2, a quarter on 4 after a rest on 3.
    const [q, e] = parseTab(tab(16, '5-----------------5'), 'A')
    const line = [
      { ...q!, dur: 4 },
      { ...e!, dur: 2 },
      { ...e!, at: 12, dur: 4 },
    ]
    expect(words(pieces(line, 4, true))).toEqual(['q r8 8 rq q'])
    expect(words(pieces(line, 4))).toEqual(['q ~8 8 ~q q'])
    expect(pieces(line, 4, true)[0]!.map((p) => p.at)).toEqual([0, 4, 6, 8, 12])
    // Shuffle: a rest for the first two thirds of a beat.
    expect(
      words(
        pieces(
          [
            { ...q!, dur: 3 },
            { ...e!, at: 5, dur: 7 },
          ],
          3,
          true,
        ),
      ),
    ).toEqual(['qd rq 8 ~hd'])
  })

  it('keeps a double stop together', () => {
    const [bar] = pieces(parseTab(tab(16, '5', '5'), 'A'), 4)
    expect(bar!.map((p) => p.notes.map((n) => n.note))).toEqual([['E', 'A']])
  })
})

describe('writtenNotes', () => {
  const write = (...lines: string[]) =>
    writtenNotes(parseTab(tab(16, ...lines), 'A'), 'A', 'minor-pentatonic')
  const say = (ns: ReturnType<typeof write>) =>
    ns.map((n) => `${n.at}+${n.dur} ${n.grace ? `(${n.grace.note})` : ''}${n.note}`)

  it('writes a bend at its target, spelled in the key, with the fretted pitch as a grace note', () => {
    // B string fret 8 is G, bent up a whole step to A; then a plain E.
    expect(say(write('', '8b10--------5'))).toEqual(['0+4 (G)A', '4+12 E'])
    const [bent] = write('', '8b10--------5')
    expect([bent!.midi, bent!.grace!.midi]).toEqual([69, 67])
  })

  it('writes a bend and release as the target, then the fretted pitch, slurred', () => {
    const ns = write('', '8b10r8---------5')
    expect(say(ns)).toEqual(['0+3 (G)A', '3+2 G', '5+11 E'])
    expect(links(pieces(ns, 4).flat())).toEqual([{ kind: 'slur', from: 0, to: 1, heads: [0, 0] }])
  })
})

describe('links', () => {
  const of = (...lines: string[]) => {
    const flat = pieces(parseTab(tab(16, ...lines), 'A'), 4).flat()
    return links(flat).map((l) => [l.kind, ...[l.from, l.to].map((i) => flat[i]!.notes[0]!.note), ...l.heads])
  }

  it('slurs a hammer-on and a pull-off to the next note on the string, and draws a line for a slide', () => {
    expect(of('5h-8p-5--5/-7')).toEqual([
      ['slur', 'A', 'C', 0, 0],
      ['slur', 'C', 'A', 0, 0],
      ['slide', 'A', 'B', 0, 0],
    ])
  })

  it('slides each note of a double stop, but slurs the pair once', () => {
    expect(of('5/-7', '5/-7')).toEqual([
      ['slide', 'E', 'F#', 0, 0],
      ['slide', 'E', 'F#', 1, 1],
    ])
    expect(of('5h-7', '5h-7')).toEqual([['slur', 'E', 'F#', 0, 0]])
  })
})

describe('writtenKey', () => {
  it('spells from the note name, an octave above the sound (guitar is written up an octave)', () => {
    expect(writtenKey({ note: 'C', midi: 60 })).toBe('c/5')
    expect(writtenKey({ note: 'Eb', midi: 63 })).toBe('eb/5')
    expect(writtenKey({ note: 'B#', midi: 60 })).toBe('b#/4')
    expect(writtenKey({ note: 'F##', midi: 43 })).toBe('f##/3')
  })
})

describe('keySignature', () => {
  it('names the key of the lick', () => {
    expect(keySignature('A', true)).toBe('Am')
    expect(keySignature('Db', false)).toBe('Db')
    expect(keySignature('D#', true)).toBe('D#m')
  })
})
