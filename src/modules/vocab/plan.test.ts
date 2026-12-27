import { describe, expect, it } from 'vitest'
import { parseTab, SAMPLE_LICKS } from '../../theory/licks'
import {
  burstPlan,
  cursorAt,
  expectedNotes,
  follow,
  FOLLOW_START,
  fretSpan,
  isMinor,
  lickTonic,
  keyOptions,
  nextKeys,
  targetBpm,
  techniquesOf,
  type Follow,
} from './plan'

const tab = (...lines: string[]) => {
  const rows = [...lines, ...Array<string>(6 - lines.length).fill('')]
  const width = Math.ceil(Math.max(1, ...rows.map((l) => l.length)) / 3) * 3
  return rows.map((l) => l.padEnd(width, '-')).join('\n')
}
const heard = (
  f: Follow,
  midis: number[],
  exp = expectedNotes(parseTab(tab('5--7--8--7'), 'A')),
  cents = 0,
) => midis.reduce((s, midi) => follow(s, { midi, cents }, exp), f)

describe('expectedNotes', () => {
  it('lists one entry per onset, named with its octave', () => {
    const exp = expectedNotes(parseTab(tab('5--7', '------5'), 'A'))
    expect(exp).toMatchObject([
      { midis: [69], name: 'A4' },
      { midis: [71], name: 'B4' },
      { midis: [64], name: 'E4' },
    ])
  })

  it('takes either note of a double stop, and a bend at either pitch', () => {
    const exp = expectedNotes(parseTab(tab('5', '5', '------7b9'), 'A'))
    expect(exp.map((e) => e.midis)).toEqual([
      [64, 69],
      [62, 64],
    ])
    expect(exp[0]!.name).toBe('E4 + A4')
  })

  it('leaves muted notes out and hears a re-picked note once', () => {
    const exp = expectedNotes(parseTab(tab('', '', '', '', '7--7--7x-9'), 'E'))
    expect(exp.map((e) => e.midis)).toEqual([[52], [54]])
  })
})

describe('follow', () => {
  it('passes when every note is heard in order', () => {
    const s = heard(FOLLOW_START, [69, 71, 72, 71])
    expect(s.at).toBe(4)
    expect(s.message).toBe('Heard it')
  })

  it('counts progress and names a wrong note without failing', () => {
    expect(heard(FOLLOW_START, [69, 71]).message).toBe('Heard 2 of 4')
    const s = heard(FOLLOW_START, [69, 60])
    expect(s.at).toBe(1)
    expect(s.message).toBe('Heard C4, expected B4')
  })

  it('needs the right note within 20 cents', () => {
    const s = heard(FOLLOW_START, [69], undefined, 30)
    expect(s.at).toBe(0)
    expect(s.message).toBe('Right note, 30¢ sharp')
  })

  it('lets the note before ring again, and a slide pass through', () => {
    expect(heard(FOLLOW_START, [69, 69, 70, 71]).at).toBe(2)
  })

  it('starts over after more than three stray notes in a row', () => {
    expect(heard(FOLLOW_START, [69, 71, 60, 61, 62]).at).toBe(2)
    expect(heard(FOLLOW_START, [69, 71, 60, 61, 62, 63]).at).toBe(0)
    expect(heard(FOLLOW_START, [69, 71, 60, 61, 62, 69]).at).toBe(1)
  })

  it('stays passed', () => {
    expect(heard(FOLLOW_START, [69, 71, 72, 71, 40]).message).toBe('Heard it')
  })
})

describe('burstPlan', () => {
  // Four quarter notes in one bar of 16ths, then a note on beat 1 of bar 2.
  const notes = parseTab(tab('5-----------7-----------8-----------7-----------5-----------'), 'A')

  it('runs a count-in, each half with a bar of hold after it, then the whole lick', () => {
    const plan = burstPlan(notes, 4)
    expect(plan.map((s) => [s.kind, s.from, s.steps])).toEqual([
      ['count', 0, 16],
      ['a', 0, 12],
      ['hold', 0, 16],
      ['b', 12, 8],
      ['hold', 0, 16],
      ['linked', 0, 20],
      ['hold', 0, 16],
    ])
  })

  it('puts the cursor on the lick step being played, none in a count or hold', () => {
    const plan = burstPlan(notes, 4)
    expect(cursorAt(plan, 0)).toBeNull()
    expect(cursorAt(plan, 16)).toBe(0)
    expect(cursorAt(plan, 27)).toBe(11)
    expect(cursorAt(plan, 28)).toBeNull()
    expect(cursorAt(plan, 44)).toBe(12)
    expect(cursorAt(plan, 68)).toBe(0)
    expect(cursorAt(plan, 1000)).toBeNull()
  })

  it('keeps a half that starts off the beat on its beat, in triplets too', () => {
    const plan = burstPlan(parseTab(tab('5--7--8-----7'), 'A'), 3)
    expect(plan.map((s) => [s.kind, s.from, s.steps])).toEqual([
      ['count', 0, 12],
      ['a', 0, 3],
      ['hold', 0, 12],
      ['b', 0, 6],
      ['hold', 0, 12],
      ['linked', 0, 6],
      ['hold', 0, 12],
    ])
  })

  it('has no halves for a one-note lick', () => {
    expect(burstPlan(parseTab(tab('5~'), 'A'), 4).map((s) => s.kind)).toEqual(['count', 'linked', 'hold'])
  })
})

describe('keys', () => {
  it('offers the 12 major keys, or their relative minors for a minor lick', () => {
    expect(keyOptions(false)).toEqual(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'])
    expect(keyOptions(true)).toEqual(['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'Bb', 'F', 'C', 'G', 'D'])
  })

  it('walks three keys round the circle from the home key', () => {
    expect(nextKeys('A', true)).toEqual(['E', 'B', 'F#'])
    expect(nextKeys('D', false)).toEqual(['A', 'E', 'B'])
    expect(nextKeys('F', false)).toEqual(['C', 'G', 'D'])
    expect(nextKeys('Eb', true)).toEqual(['Bb', 'F', 'C'])
  })

  it('reads a lick as minor from its scale', () => {
    expect(SAMPLE_LICKS.map(isMinor)).toEqual([true, true, false])
    // In a week in Db a minor lick is in C# minor, a major one in Db.
    expect(SAMPLE_LICKS.map((l) => lickTonic(l, 'Db'))).toEqual(['C#', 'C#', 'Db'])
  })
})

describe('fretSpan', () => {
  const notes = parseTab(tab('', '', '5/----7-----9/----12~'), 'C', 'minor-pentatonic')
  it('names a window and 4 frets more, from the capo', () => {
    expect(fretSpan(notes.slice(0, 2))).toBe('5–9')
    expect(fretSpan(notes.slice(0, 2), 0, 4)).toBe('4–8')
    expect(fretSpan(notes.slice(0, 2), 2, 4)).toBe('2–6')
    expect(fretSpan(notes.slice(0, 2), 5, 4)).toBe('0–3')
  })

  it('reaches the highest note of a wide fingering', () => {
    expect(fretSpan(notes)).toBe('5–12')
  })
})

describe('techniquesOf', () => {
  it('tags the marks in the tab, in order, and two notes in a column', () => {
    expect(techniquesOf(parseTab(tab('5h-7--8b10r8', '5'), 'A'))).toEqual(['legato', 'bend', 'double-stop'])
    expect(techniquesOf(parseTab(tab('5/-7--8~-5x'), 'A'))).toEqual(['slide', 'vibrato', 'mute'])
  })
})

describe('targetBpm', () => {
  it('takes the tempo of the style’s backing', () => {
    expect(SAMPLE_LICKS.map(targetBpm)).toEqual([100, 96, 80])
  })
})
