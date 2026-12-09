import { expect, it } from 'vitest'
import { Note } from 'tonal'

it('tonal spells a perfect 4th above F as Bb', () => {
  expect(Note.transpose('F', '4P')).toBe('Bb')
})
