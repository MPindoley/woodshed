/** Common progressions as chart text in Nashville numbers, each with a style that suits it (an id in audio/styles). */
export const PROGRESSIONS = [
  { name: 'Pop: 1 5 6- 4', text: '1 5 6- 4', style: 'pop' },
  { name: 'Pop: 1 4 6- 5', text: '1 4 6- 5', style: 'pop' },
  { name: 'Pop: 4 1 5 6-', text: '4 1 5 6-', style: 'pop' },
  { name: 'Three chords: 1 4 5 1', text: '1 4 5 1', style: 'country' },
  { name: 'Minor home: 6- 4 1 5', text: '6- 4 1 5', style: 'pop68' },
  { name: '12-bar blues', text: '17 47 17 17 47 47 17 17 57 47 17 57', style: 'shuffle' },
  { name: 'Slow 12-bar blues', text: '17 47 17 17 47 47 17 17 57 47 17 (17 57)', style: 'slowBlues' },
  { name: '8-bar blues', text: '17 57 47 47 17 57 17 57', style: 'shuffle' },
  { name: '2- 5 1', text: '2-7 57 1maj7 1maj7', style: 'neoSoul' },
  { name: '1 6- 2- 5', text: '1 6- 2- 5', style: 'ballad' },
  { name: 'Mixolydian: 1 b7 4', text: '1 b7 4 1', style: 'country' },
  { name: 'Neo-soul: 4maj7 3-7 2-7 1maj7', text: '4maj7 3-7 2-7 1maj7', style: 'neoSoul' },
  { name: 'Borrowed 4-', text: '1 4 4- 1', style: 'ballad' },
  { name: 'Borrowed b6 b7', text: '1 b6 b7 1', style: 'pop' },
  { name: 'Secondary dominants', text: '1 37 6- 17 4 27 57 1', style: 'country' },
  { name: 'Funk vamp: 1-7 4', text: '1-7 1-7 47 47', style: 'funk' },
] as const
