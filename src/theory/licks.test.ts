import { describe, expect, it } from 'vitest'
import {
  formatTab,
  lickFits,
  lickNotes,
  lickPositions,
  misnamedLine,
  parseTab,
  placeNotes,
  SAMPLE_LICKS,
  type Lick,
  type LickNote,
} from './licks'
import { parseBars } from './numbers'
import { SCALES } from './scales'

/** Six tab lines from the given ones, high E first, padded with dashes to whole 3-character steps. */
const tab = (...lines: string[]) => {
  const rows = [...lines, ...Array<string>(6 - lines.length).fill('')]
  const width = Math.ceil(Math.max(1, ...rows.map((l) => l.length)) / 3) * 3
  return rows.map((l) => l.padEnd(width, '-')).join('\n')
}
const raw = (...lines: string[]) => lines.join('\n')
const brief = (ns: LickNote[]) => ns.map((n) => `${n.string}:${n.fret}@${n.at}+${n.dur}`)
const lick = (id: string) => SAMPLE_LICKS.find((l) => l.id === id)!

describe('parseTab', () => {
  it('reads strings, frets, pitches and degrees from the tonic', () => {
    const notes = parseTab(tab('', '8--5', '------7'), 'A')
    expect(notes.map((n) => [n.string, n.fret, n.midi, n.note, n.degree])).toEqual([
      [2, 8, 67, 'G', 'b7'],
      [2, 5, 64, 'E', '5'],
      [3, 7, 62, 'D', '4'],
    ])
  })

  it('puts step k at characters 3k to 3k+2 on every line', () => {
    expect(brief(parseTab(tab('7--5-----3'), 'C'))).toEqual(['1:7@0+1', '1:5@1+2', '1:3@3+1'])
    expect(brief(parseTab(tab('7', '---5'), 'C'))).toEqual(['1:7@0+1', '2:5@1+1'])
  })

  it('lasts each note until the next step with any note, the last one to the end', () => {
    expect(brief(parseTab(tab('5', '---8--------'), 'A'))).toEqual(['1:5@0+1', '2:8@1+3'])
  })

  it('reads aligned double stops, low string first', () => {
    expect(parseTab(tab('9--', '10-'), 'D').map((n) => [n.string, n.note, n.at])).toEqual([
      [2, 'A', 0],
      [1, 'C#', 0],
    ])
    expect(brief(parseTab(tab('---9--10-', '---10-12-'), 'D'))).toEqual([
      '2:10@1+1',
      '1:9@1+1',
      '2:12@2+1',
      '1:10@2+1',
    ])
  })

  it('reads a two-digit hammer-on in consecutive 16ths, the h anywhere between the notes', () => {
    const notes = parseTab(tab('10h12-'), 'E')
    expect(notes.map((n) => [n.fret, n.at, n.tech])).toEqual([
      [10, 0, ['hammer']],
      [12, 1, []],
    ])
    expect(parseTab(tab('7-h9--'), 'E')).toEqual(parseTab(tab('7h-9--'), 'E'))
  })

  it('lets a note spill into later steps on its line, the next note starting on a step after it', () => {
    expect(brief(parseTab(tab('7b9r7-------5--'), 'A'))).toEqual(['1:7@0+4', '1:5@4+1'])
    expect(brief(parseTab(tab('7b9r7-5', '---7'), 'A'))).toEqual(['1:7@0+1', '2:7@1+1', '1:5@2+1'])
  })

  it('ignores string names and bar lines', () => {
    const plain = parseTab(tab('5--7--', '', '---7--'), 'A')
    const named = parseTab(
      raw('e|5--7--|', 'B|------|', 'G|---7--|', 'D|------|', 'A|------|', 'E|------|'),
      'A',
    )
    expect(named).toEqual(plain)
    const barred = raw('e|5--|7--|', 'B|---|---|', 'G|---|7--|', 'D|---|---|', 'A|---|---|', 'E|---|---|')
    expect(parseTab(barred, 'A')).toEqual(plain)
  })

  it('skips blank lines around the tab', () => {
    expect(parseTab(`\n${tab('5')}\n\n`, 'A')).toEqual(parseTab(tab('5'), 'A'))
  })

  it('reads bends, releases, vibrato and mutes', () => {
    const [bend, rel, vib, mute] = parseTab(tab('', '', '7b9---7b9r7-7~-7x'), 'A')
    expect([bend!.at, bend!.tech, bend!.bend]).toEqual([0, ['bend'], 2])
    expect([rel!.at, rel!.tech, rel!.bend]).toEqual([2, ['bend', 'release'], 2])
    expect([vib!.at, vib!.tech]).toEqual([4, ['vibrato']])
    expect([mute!.at, mute!.tech, mute!.midi]).toEqual([5, ['mute'], 62])
    expect(parseTab(tab('', '', '7b10~'), 'A')[0]).toMatchObject({ tech: ['bend', 'vibrato'], bend: 3 })
  })

  it('puts h p / \\ on the note before the move', () => {
    const notes = parseTab(tab('5h-7p-5', '', '7/-9--9\\-7'), 'A')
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

  it('spells scale tones by the scale and the rest chromatically, from the tonic', () => {
    const blues = parseTab(tab('', '', '', '', '6'), 'A', 'blues')[0]!
    expect([blues.degree, blues.note]).toEqual(['b5', 'Eb'])
    const plain = parseTab(tab('', '', '', '', '6'), 'A')[0]!
    expect([plain.degree, plain.note]).toEqual(['#4', 'D#'])
    expect(parseTab(tab('11'), 'Bb').map((n) => [n.degree, n.note])).toEqual([['4', 'Eb']])
    expect(parseTab(tab('', '', '', '', '4'), 'F#', 'major').map((n) => n.note)).toEqual(['C#'])
    expect(parseTab(tab('', '', '', '', '', '1'), 'F#', 'major').map((n) => n.note)).toEqual(['E#'])
  })

  it.each([
    ['six lines', '5-\n7-', /six lines/],
    [
      'unequal line lengths',
      raw('5-----', '------', '---', '------', '------', '------'),
      /Line 3 \(G string\) has 3 .*line 1 has 6/,
    ],
    ['a length off the grid', raw(...Array<string>(6).fill('5---')), /multiple of 3/],
    ['a misaligned note', tab('5-7'), /Line 1 \(e string\), column 3: a note starts on a step/],
    ['unknown marks', tab('5q'), /Line 1 \(e string\), column 2: "q"/],
    ['a mark apart from its fret', tab('7-~'), /column 3: "~" goes right after its fret/],
    ['h with no note before it', tab('', 'h5'), /Line 2 \(B string\), column 1: "h" links two notes/],
    ['two links between two notes', tab('5hh7'), /column 3: one h p/],
    ['a bare mute', tab('', '', 'x'), /Line 3 \(G string\), column 1: .*5x/],
    ['frets past 24', tab('57'), /fret 57/],
    ['a bend down', tab('7b5'), /bend goes up/],
    ['a bend over 4 frets', tab('7b12'), /1 to 4 frets/],
    ['a release without a bend', tab('7r7'), /release follows a bend/],
    ['a release elsewhere', tab('7b9r8'), /back to the fretted note/],
    ['a hammer-on with nothing after it', tab('5h'), /Line 1 \(e string\), column 1: .*higher note after it/],
    ['a pull-off that goes up', tab('5p-7'), /lower note after it/],
    ['a slide up that goes down', tab('', '', '9/-7'), /Line 3 \(G string\).*higher note/],
    ['no notes', tab('---'), /No notes/],
  ])('throws on %s, naming the line', (_, text, message) => {
    expect(() => parseTab(text, 'A')).toThrow(message)
  })

  it('counts columns in the typed line, string name included', () => {
    const typed = raw('e|----5-', 'B|------', 'G|------', 'D|------', 'A|------', 'E|------')
    expect(() => parseTab(typed, 'A')).toThrow(/Line 1 \(e string\), column 7: a note starts on a step/)
  })
})

describe('formatTab', () => {
  it('writes six named lines on the grid with a bar line every 4 beats', () => {
    const lines = formatTab(parseTab(tab('5--'.repeat(17)), 'A')).split('\n')
    expect(lines.map((l) => l.slice(0, 2))).toEqual(['e|', 'B|', 'G|', 'D|', 'A|', 'E|'])
    expect(lines[0]).toBe(`e|${'5--'.repeat(16)}|5--|`)
    expect(lines[1]).toBe(`B|${'-'.repeat(48)}|---|`)
    expect(formatTab(parseTab(tab('5--'.repeat(13)), 'A'), 3).split('\n')[0]).toBe(
      `e|${'5--'.repeat(12)}|5--|`,
    )
  })

  it.each([
    ['16ths on one string', tab('7--5--3--')],
    ['a two-digit hammer-on in consecutive 16ths', tab('10h12-15p12-', '', '', '9')],
    ['spills', tab('', '', '7b9r7-------5--', '12b14r12-10~')],
    ['every mark', tab('', '', '7b9r7-5h-7p-5/-7\\-5~-5x', '7b10')],
    ['double stops', tab('9--10-', '10-12-')],
    ['leading and trailing rests', tab('------5--------')],
  ])('round-trips %s', (_, text) => {
    const notes = parseTab(text, 'A')
    expect(parseTab(formatTab(notes), 'A')).toEqual(notes)
  })

  it('writes every sample lick back as its own tab', () => {
    for (const l of SAMPLE_LICKS) expect(formatTab(parseTab(l.tab, l.tonic, l.scale), l.perBeat)).toBe(l.tab)
  })

  it("throws when a note's marks run into the next note on its string", () => {
    // In C the bend-release is 10b12r10: 8 characters and a dash, but the next G-string note is 2 steps on.
    expect(() => formatTab(lickNotes(lick('blues-bend-release'), 'C'), 3)).toThrow(
      /10b12r10 on the G string needs 3 steps before the next note there, and has 2/,
    )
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
    const open: Lick = { ...lick('funk-sixteenths'), tab: tab('', '', '', '', '', '0--3--0') }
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

describe('lickPositions windows', () => {
  it('never offers the home window twice, even when a wide home fingering has a twin', () => {
    // Home spans frets 2–9 in A; a re-fingering from fret 2 used to join it as a second "home".
    const own: Lick = {
      ...lick('blues-bend-release'),
      tonic: 'C',
      scale: 'minor-pentatonic',
      tab: tab('', '', '5/----7-----9/----12~'),
    }
    const windows = lickPositions(own, 'A').map((p) => p.window)
    expect(windows).toHaveLength(3)
    expect(new Set(windows).size).toBe(3)
  })
})

describe('lickPositions marks', () => {
  it('offers only windows that keep every slide, slur and bend, and no note an octave off', () => {
    const marks = (ns: LickNote[]) => ns.flatMap((n) => n.tech).join()
    for (const l of SAMPLE_LICKS)
      for (const tonic of ['A', 'D', 'Eb'])
        for (const p of lickPositions(l, tonic)) {
          const home = lickNotes(l, tonic)
          expect(marks(p.notes), `${l.id} at ${p.window}`).toBe(marks(home))
          const moved = new Set(p.notes.map((n, i) => n.midi - home[i]!.midi))
          expect(moved.size, `${l.id} at ${p.window}`).toBe(1)
        }
  })
})

describe('a placement moves the phrase as a whole', () => {
  it('goes up an octave together when one note would fall off the neck', () => {
    // From fret 0 the low window fits every note but the first an octave down: below the low E.
    const low = parseTab(tab('', '', '', '', '', '0--3--5'), 'E')
    const down = low.map((n) => ({ ...n, midi: n.midi - 1 }))
    const placed = placeNotes(down, 0)
    expect(placed.map((n) => n.midi - down[placed.indexOf(n)]!.midi)).toEqual([12, 12, 12])
  })
})

describe('with a capo', () => {
  const blues = lick('blues-bend-release')

  it('keeps the home shape when it sits above the capo, else plays it 12 frets up', () => {
    const home = lickNotes(blues)
    expect(lickNotes(blues, 'A', undefined, 3)).toEqual(home)
    const up = lickNotes(blues, 'A', undefined, 7)
    expect(up.map((n) => [n.string, n.fret])).toEqual(home.map((n) => [n.string, n.fret + 12]))
    expect(up.map((n) => n.tech)).toEqual(home.map((n) => n.tech))
  })

  it('never bends, slides or shakes the open string at the capo', () => {
    const shake: Lick = { ...blues, tab: tab('5~-8--') }
    expect(lickNotes(shake, 'A', undefined, 4).map((n) => n.fret)).toEqual([5, 8])
    expect(lickNotes(shake, 'A', undefined, 5).map((n) => n.fret)).toEqual([17, 20])
  })

  it('offers positions at or above the capo only, home among them', () => {
    for (const l of SAMPLE_LICKS)
      for (const capo of [2, 5, 7, 9]) {
        const ps = lickPositions(l, l.tonic, capo)
        expect(ps.map((p) => p.notes)).toContainEqual(lickNotes(l, l.tonic, undefined, capo))
        for (const p of ps) {
          expect(p.window, `${l.id} capo ${capo}`).toBeGreaterThanOrEqual(capo)
          for (const n of p.notes) expect(n.fret >= capo && n.fret <= 22, `${l.id} capo ${capo}`).toBe(true)
        }
      }
  })
})

describe('misnamedLine', () => {
  it('says when a line is named for another string: tab is read in standard tuning', () => {
    const six = (...names: string[]) => names.map((n) => `${n}|---`).join('\n')
    expect(misnamedLine(six('e', 'B', 'G', 'D', 'A', 'D'))).toBe(
      'Line 6 is named D, but it is read as the E string: licks are written for standard tuning.',
    )
    expect(misnamedLine(six('e', 'B', 'G', 'D', 'A', 'Eb'))).toMatch(/^Line 6 is named Eb/)
    expect(misnamedLine(six('E', 'b', 'g', 'd', 'a', 'e'))).toBe('')
    expect(misnamedLine('---\n---\n---\n---\n---\n---')).toBe('')
  })
})

describe('lickFits', () => {
  const fits = (chord: string, chart: string) => lickFits({ fits: chord }, parseBars(chart))

  it('takes a chart that has the lick’s chord on the same degree, plain or extended', () => {
    expect(fits('17', '17 47 17 57')).toBe(true)
    expect(fits('17', '19 49')).toBe(true)
    expect(fits('1', '1 5 6- 4')).toBe(true)
    expect(fits('1', '4maj7 1maj7')).toBe(true)
    expect(fits('2-7', '(2-7 57) 1maj7')).toBe(true)
  })

  it('leaves a 9th to the lick: a 7th chord takes it', () => {
    expect(fits('1-9', '1-7 47')).toBe(true)
    expect(fits('1maj9', '2-7 57 1maj7')).toBe(true)
  })

  it('leaves out a chart whose chord clashes, lacks the 7th or sits on another degree', () => {
    expect(fits('17', '1 5 6- 4')).toBe(false)
    expect(fits('17', '1maj7 57')).toBe(false)
    expect(fits('1-7', '17 47')).toBe(false)
    expect(fits('1maj7', '1 4')).toBe(false)
  })
})
