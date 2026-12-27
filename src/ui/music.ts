const SIGN = (s: string) => s.replace(/b/g, '♭').replace(/#/g, '♯')

/**
 * Display text for note names, degrees, chord symbols and numerals with real ♭ ♯ glyphs (Bb → B♭, b3 → ♭3,
 * F#m7b5 → F♯m7♭5, bVII → ♭VII). Only touches accidentals attached to a note letter, a digit or a numeral, so
 * words pass through. Display only: the engine keeps ASCII spellings.
 */
export function music(text: string): string {
  return text
    .replace(/\b([A-G])(bb|##|b|#)(?![a-z])/g, (_, l: string, a: string) => l + SIGN(a))
    .replace(
      /\b([A-G])(bb|##|b|#)(?=(m|maj|dim|aug|sus|add|ø|°|\+|\d))/g,
      (_, l: string, a: string) => l + SIGN(a),
    )
    .replace(/(^|[^A-Za-z])(bb|##|b|#)(?=\d)/g, (_, p: string, a: string) => p + SIGN(a))
    .replace(
      /(^|[\s(/])(b|#)(?=(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(maj|sus|add|\d|[°ø+]|\b))/g,
      (_, p: string, a: string) => p + SIGN(a),
    )
}
