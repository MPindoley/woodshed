import { describe, expect, it } from 'vitest'
import {
  formatTab,
  lickNotes,
  lickPositions,
  parseTab,
  SAMPLE_LICKS,
  type Lick,
  type LickNote,
} from './licks'
import { SCALES } from './scales'

/** Six tab lines from the given ones, high E first; the rest are empty. */
const tab = (...lines: string[]) =>
  [...lines, ...Array(6 - lines.length).fill('-')].map((l) => l || '-').join('\n')
const brief = (ns: LickNote[]) => ns.map((n) => `${n.string}:${n.fret}@${n.at}+${n.dur}`)
const lick = (id: string) => SAMPLE_LICKS.find((l) => l.id === id)!

describe('parseTab', () => {
  it('reads strings, frets, pitches and degrees from the tonic', () => {
    const notes = parseTab(tab('------', '8-5---', '----7-'), 'A')
    expect(notes.map((n) => [n.string, n.fret, n.midi, n.note, n.degree])).toEqual([
      [2, 8, 67, 'G', 'b7'],
      [2, 5, 64, 'E', '5'],
      [3, 7, 62, 'D', '4'],
    ])
  })

  it('counts a note and its dash as one step; every further dash is another step', () => {
    // Adjacent 16ths on one string, then a gap, then a string change.
    expect(brief(parseTab(tab('7-5--3--'), 'C'))).toEqual(['1:7@0+1', '1:5@1+2', '1:3@3+2'])
    expect(brief(parseTab(tab('---7-'), 'C'))).toEqual(['1:7@3+1'])
  })

  it('lasts each note until the next column with any note, the last one to the end', () => {
    expect(brief(parseTab(tab('5-----', '--8---'), 'A'))).toEqual(['1:5@0+1', '2:8@1+3'])
  })

  it('reads two-digit frets, even back to back on one string', () => {
    expect(brief(parseTab(tab('10-12-15-'), 'E'))).toEqual(['1:10@0+1', '1:12@1+1', '1:15@2+1'])
  })

  it('ignores string names and bar lines', () => {
    const plain = parseTab(tab('5-7-', '----', '--7-'), 'A')
    const named = parseTab(['e|5-7-|', 'B|----|', 'G|--7-|', 'D|----|', 'A|----|', 'E|----|'].join('\n'), 'A')
    expect(named).toEqual(plain)
    const barred = parseTab(tab('5-|7-', '--|--', '--|--'), 'A')
    expect(brief(barred)).toEqual(brief(parseTab(tab('5-7-'), 'A')))
  })

  it('skips blank lines around the tab', () => {
    expect(parseTab(`\n${tab('5-')}\n\n`, 'A')).toEqual(parseTab(tab('5-'), 'A'))
  })

  it('reads bends, releases, vibrato and mutes', () => {
    const [bend, rel, vib, mute] = parseTab(tab('', '', '7b9--7b9r7--7~--7x-'), 'A')
    expect([bend!.tech, bend!.bend]).toEqual([['bend'], 2])
    expect([rel!.tech, rel!.bend]).toEqual([['bend', 'release'], 2])
    expect(vib!.tech).toEqual(['vibrato'])
    expect([mute!.tech, mute!.midi]).toEqual([['mute'], 62])
    expect(parseTab(tab('', '', '7b10~'), 'A')[0]).toMatchObject({ tech: ['bend', 'vibrato'], bend: 3 })
  })

  it('puts h p / \\ on the note before the move; the mark stands in for the dash', () => {
    const notes = parseTab(tab('5h7p5-', '', '7/9-9\\7-'), 'A')
    expect(notes.map((n) => [n.string, n.fret, n.at, n.tech.join()])).toEqual([
      [3, 7, 0, 'slide-up'],
      [1, 5, 0, 'hammer'],
      [3, 9, 1, ''],
      [1, 7, 1, 'pull'],
      [3, 9, 2, 'slide-down'],
      [1, 5, 2, ''],
      [3, 7, 3, ''],
    ])
  })

  it('reads two notes in one column as a double stop, low string first', () => {
    const notes = parseTab(tab('9--', '10-'), 'D')
    expect(notes.map((n) => [n.string, n.note, n.at])).toEqual([
      [2, 'A', 0],
      [1, 'C#', 0],
    ])
  })

  it('lines up a column to its widest note', () => {
    expect(brief(parseTab(tab('7b9r7-5-', '5-----7-'), 'A'))).toEqual([
      '2:5@0+1',
      '1:7@0+1',
      '2:7@1+1',
      '1:5@1+1',
    ])
  })

  it('spells scale tones by the scale and the rest chromatically, from the tonic', () => {
    const blues = parseTab(tab('', '', '', '', '6-'), 'A', 'blues')[0]!
    expect([blues.degree, blues.note]).toEqual(['b5', 'Eb'])
    const plain = parseTab(tab('', '', '', '', '6-'), 'A')[0]!
    expect([plain.degree, plain.note]).toEqual(['#4', 'D#'])
    expect(parseTab(tab('11-'), 'Bb').map((n) => [n.degree, n.note])).toEqual([['4', 'Eb']])
    expect(parseTab(tab('', '', '', '', '4-'), 'F#', 'major').map((n) => n.note)).toEqual(['C#'])
    expect(parseTab(tab('', '', '', '', '', '1-'), 'F#', 'major').map((n) => n.note)).toEqual(['E#'])
  })

  it.each([
    ['six lines', '5-\n7-', /six lines/],
    ['unknown marks', tab('5q'), /Line 1 \(e string\), column 2/],
    ['marks without a fret', tab('', 'h5'), /Line 2 \(B string\), column 1: .*h/],
    ['a bare mute', tab('', '', 'x-'), /Line 3 \(G string\), column 1: .*5x/],
    ['frets past 24', tab('57-'), /fret 57/],
    ['a bend down', tab('7b5-'), /bend goes up/],
    ['a bend over 4 frets', tab('7b12-'), /1 to 4 frets/],
    ['a release without a bend', tab('7r7-'), /release follows a bend/],
    ['a release elsewhere', tab('7b9r8-'), /back to the fretted note/],
    [
      'a hammer-on with nothing after it',
      tab('5h--'),
      /Line 1 \(e string\), column 1: .*higher note after it/,
    ],
    ['a pull-off that goes up', tab('5p7-'), /lower note after it/],
    ['a slide up that goes down', tab('', '', '9/7-'), /Line 3 \(G string\).*higher note/],
    ['a note inside another note', tab('7b9r7-', '--5---'), /Line 2 \(B string\), column 3: .*inside/],
    ['no notes', tab('----'), /No notes/],
  ])('names the line and column of %s', (_, text, message) => {
    expect(() => parseTab(text, 'A')).toThrow(message)
  })

  it('counts columns in the typed line, string name included', () => {
    expect(() => parseTab(['e|--5q', ...Array(5).fill('B|----')].join('\n'), 'A')).toThrow(/column 6/)
  })
})

describe('formatTab', () => {
  it('writes six named lines with a bar line every 4 beats', () => {
    const text = formatTab(parseTab(tab('5-'.repeat(17)), 'A'))
    const lines = text.split('\n')
    expect(lines.map((l) => l.slice(0, 2))).toEqual(['e|', 'B|', 'G|', 'D|', 'A|', 'E|'])
    expect(lines[0]).toBe(`e|${'5-'.repeat(16)}|5-|`)
    expect(formatTab(parseTab(tab('5-'.repeat(13)), 'A'), 3).split('\n')[0]).toBe(`e|${'5-'.repeat(12)}|5-|`)
  })

  it.each([
    ['16ths on one string', tab('7-5-3-')],
    ['back-to-back two-digit frets', tab('10-12-', '', '', '9---')],
    ['every mark', tab('', '', '7b9r7--5h7p5/7\\5~-5x-', '7b10-------------')],
    ['double stops', tab('9--10-', '10-12-')],
    ['leading and trailing rests', tab('---5----')],
  ])('round-trips %s', (_, text) => {
    const notes = parseTab(text, 'A')
    expect(parseTab(formatTab(notes), 'A')).toEqual(notes)
  })

  it('writes every sample lick back as its own tab', () => {
    for (const l of SAMPLE_LICKS) expect(formatTab(parseTab(l.tab, l.tonic, l.scale), l.perBeat)).toBe(l.tab)
  })
})

describe('SAMPLE_LICKS', () => {
  it('holds the three sample licks, every note in its scale', () => {
    expect(SAMPLE_LICKS.map((l) => [l.style, l.tonic, l.scale])).toEqual([
      ['blues', 'A', 'minor-pentatonic'],
      ['funk', 'E', 'dorian'],
      ['neo-soul', 'D', 'major'],
    ])
    expect(new Set(SAMPLE_LICKS.map((l) => l.id)).size).toBe(3)
    for (const l of SAMPLE_LICKS)
      for (const n of parseTab(l.tab, l.tonic, l.scale))
        expect(SCALES[l.scale].formula, `${l.id} ${n.note}`).toContain(n.degree)
  })

  it('uses the techniques it is tagged with', () => {
    const techs = (l: Lick) => new Set(parseTab(l.tab, l.tonic).flatMap((n) => n.tech))
    expect([...techs(lick('blues-bend-release'))]).toEqual(
      expect.arrayContaining(['bend', 'release', 'vibrato']),
    )
    expect(techs(lick('funk-sixteenths')).has('mute')).toBe(true)
    expect(techs(lick('neo-soul-slide')).has('slide-up')).toBe(true)
    const doubleStop = parseTab(lick('neo-soul-slide').tab, 'D').filter((n, _, all) =>
      all.some((m) => m !== n && m.at === n.at),
    )
    expect(doubleStop.length).toBe(2)
  })

  it('writes the funk line in 16ths and the blues lick in triplets', () => {
    expect(lick('blues-bend-release').perBeat).toBe(3)
    const funk = parseTab(lick('funk-sixteenths').tab, 'E')
    expect(
      funk.some((n, i) => i > 0 && n.at - funk[i - 1]!.at === 1 && n.string === funk[i - 1]!.string),
    ).toBe(true)
  })
})

describe('lickNotes', () => {
  const blues = lick('blues-bend-release')
  const home = parseTab(blues.tab, 'A', blues.scale)

  it('is the parsed tab in its home key', () => {
    expect(lickNotes(blues)).toEqual(home)
  })

  it('moves to another key by the nearest octave, keeping degrees, rhythm and marks', () => {
    const c = lickNotes(blues, 'C')
    expect(c.map((n) => n.fret)).toEqual(home.map((n) => n.fret + 3))
    expect(c.map((n) => n.string)).toEqual(home.map((n) => n.string))
    expect(c.map((n) => n.degree)).toEqual(home.map((n) => n.degree))
    expect(c.map((n) => n.note)).toEqual(['Bb', 'G', 'F', 'Eb', 'C'])
    expect(c.map((n) => [n.at, n.dur, n.tech, n.bend])).toEqual(
      home.map((n) => [n.at, n.dur, n.tech, n.bend]),
    )
    expect(lickNotes(blues, 'E').map((n) => n.fret)).toEqual(home.map((n) => n.fret - 5))
  })

  it('goes up an octave instead of below the nut', () => {
    const open: Lick = { ...lick('funk-sixteenths'), tab: tab('', '', '', '', '', '0-3-0-') }
    expect(lickNotes(open, 'D').map((n) => n.fret)).toEqual([10, 13, 10])
    expect(lickNotes(open, 'F').map((n) => n.fret)).toEqual([1, 4, 1])
  })

  it('re-fingers inside a 5-fret window, the same pitch classes and marks', () => {
    for (const l of SAMPLE_LICKS)
      for (const window of [0, 3, 7, 12]) {
        const notes = lickNotes(l, l.tonic, window)
        const ref = lickNotes(l)
        expect(notes.length).toBe(ref.length)
        expect(notes.map((n) => [n.at, n.dur, n.degree, n.note, n.midi % 12, n.bend])).toEqual(
          ref.map((n) => [n.at, n.dur, n.degree, n.note, n.midi % 12, n.bend]),
        )
        for (const n of notes) expect(n.midi).toBe([64, 59, 55, 50, 45, 40][n.string - 1]! + n.fret)
        expect(parseTab(formatTab(notes, l.perBeat), l.tonic, l.scale)).toEqual(notes)
      }
  })

  it('keeps a lick that fits the window wholly inside it', () => {
    const notes = lickNotes(lick('blues-bend-release'), 'A', 10)
    for (const n of notes) expect(n.fret).toBeGreaterThanOrEqual(10)
    for (const n of notes) expect(n.fret).toBeLessThanOrEqual(14)
    expect(notes.find((n) => n.bend)?.tech).toEqual(['bend', 'release'])
  })

  it('keeps a double stop on adjacent strings and a hammer-on on one string', () => {
    const neo = lick('neo-soul-slide')
    for (const window of [2, 5, 9, 14]) {
      const notes = lickNotes(neo, 'D', window)
      const ds = notes.filter((n, _, all) => all.some((m) => m !== n && m.at === n.at))
      expect(Math.abs(ds[0]!.string - ds[1]!.string)).toBe(1)
    }
    const funk = lickNotes(lick('funk-sixteenths'), 'E', 2)
    expect(funk.some((n) => n.tech.includes('hammer'))).toBe(true)
  })
})

describe('lickPositions', () => {
  it.each(SAMPLE_LICKS.flatMap((l) => ['A', 'Eb', 'G'].map((t) => [l.id, t] as const)))(
    '%s in %s: home plus two more windows that hold every note, in neck order',
    (id, tonic) => {
      const l = lick(id)
      const ps = lickPositions(l, tonic)
      expect(ps.length).toBe(3)
      expect(ps.map((p) => p.notes)).toContainEqual(lickNotes(l, tonic))
      expect(ps.map((p) => p.window)).toEqual([...ps.map((p) => p.window)].sort((a, b) => a - b))
      const fingering = (ns: LickNote[]) => ns.map((n) => `${n.string}:${n.fret}`).join()
      expect(new Set(ps.map((p) => fingering(p.notes))).size).toBe(3)
      for (const p of ps.filter((q) => fingering(q.notes) !== fingering(lickNotes(l, tonic))))
        for (const n of p.notes)
          expect(n.fret >= p.window && n.fret <= p.window + 4 && n.fret <= 17).toBe(true)
    },
  )
})

describe('lickPositions marks', () => {
  it('prefers windows that keep every slide, slur and bend', () => {
    const marks = (ns: LickNote[]) => ns.flatMap((n) => n.tech).join()
    for (const l of SAMPLE_LICKS)
      for (const p of lickPositions(l, 'D'))
        expect(marks(p.notes), `${l.id} at ${p.window}`).toBe(marks(lickNotes(l, 'D')))
  })
})
