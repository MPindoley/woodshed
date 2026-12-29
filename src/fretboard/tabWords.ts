import type { TabCol, TabNote } from './TabStaff'

const NTH = ['', 'second', 'third', 'fourth']
const BEND: Record<number, string> = {
  0.5: 'a quarter step',
  1: 'a half step',
  1.5: 'three quarters of a step',
  2: 'a whole step',
  3: '1½ steps',
  4: '2 steps',
}
const SLUR = { h: 'hammer on', p: 'pull off', '/': 'slide', '\\': 'slide' }

/** One note: its string and fret, and what it does (`to` is where its slur or slide goes). */
export function noteWords(n: TabNote, to?: TabNote) {
  if (n.text === 'x') return `string ${n.string} muted`
  return [
    `string ${n.string} fret ${n.text}`,
    n.bend && `bend up ${BEND[n.bend] ?? `${n.bend} half steps`}${n.release ? ' and release' : ''}`,
    !n.bend && n.release && 'let the bend down',
    n.vibrato && 'vibrato',
    n.slur &&
      `${SLUR[n.slur.mark]}${to ? ` to ${to.text === 'x' ? 'a muted note' : `fret ${to.text}`}` : ''}`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** A tab in words for a screen reader, one line per step that has notes: its beat, strings, frets and techniques. */
export function tabWords(cols: readonly TabCol[], perBeat: number, perRow: number): string[] {
  return cols.flatMap(({ notes, stroke }, i) => {
    if (!notes.length) return []
    const step = i % perBeat
    const where = [
      cols.length > perRow && `bar ${Math.floor(i / perRow) + 1}`,
      `beat ${Math.floor((i % perRow) / perBeat) + 1}`,
      step > 0 && `${NTH[step]} ${perBeat === 3 ? 'triplet' : '16th'}`,
      stroke && `${stroke}stroke`,
    ]
      .filter(Boolean)
      .join(', ')
    const what =
      notes.length > 1 && notes.every((n) => n.text === 'x')
        ? `muted scratch on strings ${notes.map((n) => n.string).join(', ')}`
        : notes
            .map((n) => noteWords(n, n.slur && cols[i + n.slur.to]?.notes.find((x) => x.string === n.string)))
            .join('; ')
    return [`${where[0]!.toUpperCase()}${where.slice(1)}: ${what}`]
  })
}
