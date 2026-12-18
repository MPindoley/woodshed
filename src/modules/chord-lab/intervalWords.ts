import { Interval } from 'tonal'
import { degreeToInterval } from '../../theory/intervals'
import type { Degree } from '../../theory/types'

const QUALITY: Record<string, string> = {
  P: 'perfect',
  M: 'major',
  m: 'minor',
  d: 'diminished',
  A: 'augmented',
  dd: 'doubly diminished',
  AA: 'doubly augmented',
}
const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** A degree's interval in words, for reading at arm's length: 'b3' → 'minor 3rd', '#11' → 'augmented 11th'. */
export function intervalWords(degree: Degree): string {
  if (degree === '1') return 'root'
  const { num, q } = Interval.get(degreeToInterval(degree))
  return `${QUALITY[q] ?? q} ${ordinal(num)}`
}
