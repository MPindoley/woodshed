// The pieces: whole tunes written for this app, by course level. They play, loop and slow down like any song.
import { LEVEL_1 } from './pieces/level-1'
import { LEVEL_2 } from './pieces/level-2'
import type { Song } from './song'

export const PIECES: readonly Song[] = [...LEVEL_1, ...LEVEL_2]
