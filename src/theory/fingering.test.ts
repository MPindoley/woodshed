import { describe, expect, it } from 'vitest'
import { fingers } from './fingering'
import { pentatonicBoxes } from './caged'
import { chart, voicings } from './voicings'

describe('finger numbers', () => {
  it('open C is 3 2 0 1 0', () => {
    const c = voicings('C', 'maj').find((v) => chart(v) === 'x32010')!
    expect(fingers(c.notes)).toEqual([3, 2, 0, 1, 0])
  })

  it('counts one finger per fret from the window and leaves out notes beyond reach', () => {
    const box = pentatonicBoxes('A', 'minor')
      .find((b) => b.number === 1)!
      .notes.slice(0, 2)
    expect(fingers(box, 5)).toEqual([1, 4])
    expect(fingers(box, 6)).toEqual([undefined, 3])
  })

  it('treats the capo fret as open', () => {
    const notes = [{ string: 1, fret: 2, midi: 66, note: 'F#', degree: '1' }]
    expect(fingers(notes, undefined, 2)).toEqual([0])
  })
})
