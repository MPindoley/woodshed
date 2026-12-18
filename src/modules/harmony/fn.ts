import type { ChordFunction } from '../../theory/numbers'

/**
 * Chord function on timelines (never on the neck), by letter and rule weight, never hue: tonic a heavy solid
 * rule, subdominant a grey one, dominant a double rule, outside the key a dashed hairline. The rules draw in
 * currentColor, so they read on a filled (selected) chord too.
 */
export const FN: Record<ChordFunction, { letter: string; name: string; rule: string }> = {
  tonic: { letter: 'T', name: 'tonic', rule: 'border-t-[3px] border-current' },
  subdominant: { letter: 'S', name: 'subdominant', rule: 'border-t-[3px] border-current/50' },
  dominant: { letter: 'D', name: 'dominant', rule: 'border-t-[5px] border-double border-current' },
  other: { letter: '·', name: 'outside the key', rule: 'border-t border-dashed border-current/50' },
}
