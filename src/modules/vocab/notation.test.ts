import { describe, expect, it } from 'vitest'
import { parseTab } from '../../theory/licks'
import { keySignature, pieces, writtenKey, type Piece } from './notation'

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

  it('keeps a double stop together', () => {
    const [bar] = pieces(parseTab(tab(16, '5', '5'), 'A'), 4)
    expect(bar!.map((p) => p.notes.map((n) => n.note))).toEqual([['E', 'A']])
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
