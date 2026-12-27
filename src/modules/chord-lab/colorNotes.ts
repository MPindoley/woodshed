import { QUALITIES, type QualityId } from '../../theory/chords'
import type { Degree } from '../../theory/types'

/** One plain-language line per chord tone: what it adds to the sound. */
const COLOR_NOTES: Record<Degree, string> = {
  '1': 'The root names the chord and is where the sound settles.',
  '3': 'The major 3rd makes the chord bright and settled.',
  b3: 'The minor 3rd makes it darker and more inward.',
  '5': 'The 5th adds body; it is the first note to drop when a voicing gets crowded.',
  b5: 'The flat 5th is the restless, unstable sound inside diminished chords.',
  '#5': 'The sharp 5th pulls upward, as if the chord wants to rise.',
  '2': 'The 2nd replaces the 3rd, so the chord is open and neither major nor minor.',
  '4': 'The suspended 4th replaces the 3rd and leans to fall back onto it.',
  '6': 'The 6th is a sweet, settled color that sits well on a home chord.',
  b7: 'The flat 7th adds the bluesy pull of a dominant chord that wants to move.',
  '7': 'The major 7th is lush and dreamy, a soft rub against the root.',
  bb7: 'The diminished 7th stacks minor 3rds evenly: symmetrical and full of tension.',
  '9': 'The 9th is the 2nd an octave up: shimmer without changing the chord’s job.',
  b9: 'The flat 9th is a dark, tense rub just above the root, strong on a dominant heading to minor.',
  '#9': 'The sharp 9th is the gritty clash of major and minor 3rds in a funky dominant.',
  '11': 'The 11th is the 4th an octave up; with no 3rd it sounds wide and suspended.',
  '13': 'The 13th is the 6th an octave up: a bright, jazzy color on top of a dominant.',
}

/** The tone's sentence for this chord: a b7 and a 3 do a different job in different chords. */
export function colorNote(degree: Degree, quality: QualityId): string {
  const has = (d: Degree) => QUALITIES[quality].formula.includes(d)
  if (degree === 'b7' && has('b5'))
    return 'The flat 7th turns a diminished triad into the 2 chord of a minor key, on its way to 5.'
  if (degree === 'b7' && has('b3'))
    return 'The flat 7th softens the minor chord: smooth and relaxed, happy to stay or to move on.'
  if (degree === '3' && has('b7'))
    return 'The major 3rd makes the chord bright. With the flat 7th above it, it forms the tritone that wants to resolve.'
  return COLOR_NOTES[degree]!
}
