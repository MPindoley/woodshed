import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from '../../theory/chords'
import { colorNote } from './colorNotes'

describe('what each tone does', () => {
  it('has a sentence for every tone of every chord', () => {
    for (const id of Object.keys(QUALITIES) as QualityId[])
      for (const degree of QUALITIES[id].formula)
        expect(colorNote(degree, id), `${degree} of ${id}`).toBeTruthy()
  })

  // Hand-written: the tone, the chords it is in, and what the sentence must and must not say.
  it.each([
    ['b7', ['7', '9', '11', '13', '7#9', '7b9'], /dominant/, /minor/],
    ['b7', ['m7', 'm9'], /softens the minor chord/, /dominant|bluesy/],
    ['b7', ['m7b5'], /2 chord of a minor key/, /dominant|bluesy/],
    ['3', ['maj', '6', 'maj7', 'maj9', 'add9', 'aug'], /bright/, /tritone/],
    ['3', ['7', '9', '13', '7#9', '7b9'], /tritone/, /settled/],
  ] as [string, QualityId[], RegExp, RegExp][])('%s of %s', (degree, ids, says, never) => {
    for (const id of ids) {
      expect(colorNote(degree, id)).toMatch(says)
      expect(colorNote(degree, id)).not.toMatch(never)
    }
  })
})
