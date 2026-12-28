import type { Song } from '../../theory/song'

const LARGEST = 20 * 1024 * 1024

const SAY = {
  recording: 'That’s a recording, not written music: open a Guitar Pro or MusicXML file of the song instead.',
  pdf: 'That’s a PDF, a picture of the music: open the Guitar Pro or MusicXML file it was made from instead.',
  midi: 'That’s a MIDI file, which has no strings or chords in it: open a Guitar Pro or MusicXML file instead.',
  empty: 'That file is empty: copy it to this device again, then open it.',
  big: 'That file is over 20 MB, too big for a song: open a Guitar Pro or MusicXML file.',
  unknown:
    'The app can’t read that kind of file: open a Guitar Pro file (.gp, .gpx, .gp5, .gp4 or .gp3) or a MusicXML one (.musicxml or .mxl).',
  damaged:
    'That file is damaged or isn’t a song: save it again as Guitar Pro or MusicXML in the program it came from, then open it here.',
  unread: 'That file didn’t open: copy it to this device, then try again.',
  reader:
    'The part of the app that reads files didn’t load: check your connection, then open the file again.',
}

type Kind = 'zip' | 'guitar-pro' | 'text' | 'recording' | 'pdf' | 'midi' | 'empty'

/** What a file's first bytes say it is; its name may say anything. */
const KINDS: [RegExp, Kind][] = [
  [/^$/, 'empty'],
  [/^PK[^ -~]{2}/, 'zip'],
  [/^(?:BCF[SZ]|.FICHIER GUITAR PRO)/s, 'guitar-pro'],
  [/^%PDF/, 'pdf'],
  [/^MThd/, 'midi'],
  [/^(?:ID3|OggS|fLaC|FORM|#!AMR|.E\xdf\xa3|\xff[\xf1-\xf3\xf9-\xfb]|RIFF.{4}WAVE|.{4}ftyp)/s, 'recording'],
  [/^(?:\xef\xbb\xbf|\xff\xfe|\xfe\xff)?[\s\0]*</, 'text'],
]

const latin = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes)

/**
 * MusicXML with what alphaTab skips written where it looks: a harmony's bass into the chord's name (D7/F#), and a tempo
 * set straight in the measure into a direction.
 * shortcut: not inside a compressed .mxl (`left` says so); unzip it here if his files come that way.
 */
function mended(bytes: Uint8Array): Uint8Array {
  const wide = bytes[0] === 0xff ? 'utf-16le' : bytes[0] === 0xfe ? 'utf-16be' : 'utf-8'
  const xml = new TextDecoder(wide).decode(bytes)
  if (!/<score-(?:partwise|timewise)\b/.test(xml)) throw new Error(SAY.unknown)
  const named = xml.replace(/<harmony\b[^]*?<\/harmony>/g, (harmony) => {
    const step = /<bass-step[^>]*>\s*([A-G])/.exec(harmony)?.[1]
    if (!step) return harmony
    const alter = Number(/<bass-alter[^>]*>\s*(-?\d)/.exec(harmony)?.[1] ?? 0)
    const sign = (alter < 0 ? 'b' : '#').repeat(Math.min(2, Math.abs(alter)))
    return harmony.replace('</harmony>', `<degree><degree-type text="/${step}${sign}"/></degree></harmony>`)
  })
  const timed = named.replace(
    /<direction[\s>][^]*?<\/direction>|<sound\b[^>]*\btempo=[^>]*(?:\/>|>[^]*?<\/sound>)/g,
    (part) => (part.startsWith('<sound') ? `<direction>${part}</direction>` : part),
  )
  return new TextEncoder().encode(timed)
}

/** Reads a Guitar Pro or MusicXML file into the app's own song. Throws an error in plain words when it can't. */
export async function readSongFile(file: File): Promise<Song> {
  const open = async (part: Blob) => {
    try {
      return new Uint8Array(await part.arrayBuffer())
    } catch {
      throw new Error(SAY.unread)
    }
  }
  const head = latin(await open(file.slice(0, 64)))
  const kind = KINDS.find(([start]) => start.test(head))?.[1]
  if (!kind) throw new Error(SAY.unknown)
  if (kind !== 'zip' && kind !== 'guitar-pro' && kind !== 'text') throw new Error(SAY[kind])
  if (file.size > LARGEST) throw new Error(SAY.big)

  const whole = await open(file)
  const bytes = kind === 'text' ? mended(whole) : whole
  const reader = await Promise.all([import('@coderline/alphatab/core'), import('./import/from-score')]).catch(
    () => {
      throw new Error(SAY.reader)
    },
  )
  const [{ importer }, { songFromScore }] = reader
  let song: Song
  try {
    song = songFromScore(importer.ScoreLoader.loadScoreFromBytes(bytes), file.name)
  } catch {
    throw new Error(SAY.damaged)
  }
  if (!song.bars.length || !song.tracks.length) throw new Error(SAY.damaged)
  const packed = kind === 'zip' && latin(whole).includes('META-INF/container.xml')
  if (packed && song.bars.some((b) => b.chords.length))
    song.left = [
      ...(song.left ?? []),
      'Slash basses, if it has any: a compressed .mxl file leaves them out, and a .musicxml one keeps them.',
    ]
  return song
}
