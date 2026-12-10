import type { ChordFunction } from '../../theory/numbers'

/** Chord function: a letter, a name for screen readers, and the muted timeline color (never on the neck). */
export const FN: Record<ChordFunction, { letter: string; name: string; border: string }> = {
  tonic: { letter: 'T', name: 'tonic', border: 'border-t-fn-tonic' },
  subdominant: { letter: 'S', name: 'subdominant', border: 'border-t-fn-subdominant' },
  dominant: { letter: 'D', name: 'dominant', border: 'border-t-fn-dominant' },
  other: { letter: '·', name: 'outside the key', border: 'border-t-fn-other' },
}
