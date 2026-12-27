import type { ChordFunction, FunctionNote } from '../../theory/numbers'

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

/** What a chord does with the next one, in words. All but the last two resolve, and draw an arrow. */
export const NOTE: Record<FunctionNote, string> = {
  home: 'resolves to the next chord',
  target: 'the 5 of the next chord, resolves to it',
  tritone: 'tritone substitute, resolves down a half step to the next chord',
  leading: 'leading-tone chord, resolves up a half step to the next chord',
  deceptive: 'deceptive: you expect home, and the next chord stands in for it',
  dorian: 'home of a Dorian vamp: the 4 chord holds the natural 6',
}

export const resolves = (note?: FunctionNote) => !!note && note !== 'deceptive' && note !== 'dorian'
