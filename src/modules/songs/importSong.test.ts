import * as alphaTab from '@coderline/alphatab/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { playOrder, type Song } from '../../theory/song'
import { readSongFile } from './importSong'

// A tune written for this test: a pickup, a repeat with two endings, and a guitar part on both kinds of staff.
const pitch = (name: string) =>
  `<pitch><step>${name[0]}</step>${name.includes('#') ? '<alter>1</alter>' : ''}<octave>${name.at(-1)}</octave></pitch>`
const TYPES: Record<number, string> = { 2: 'quarter', 4: 'half', 6: 'half</type><dot/><type>' }
const note = (name: string, dur: number, more = '') =>
  `<note>${pitch(name)}<duration>${dur}</duration><voice>1</voice><type>${TYPES[dur]}</type>${more}</note>`
const rest = (dur: number, staff: number) =>
  `<note><rest measure="yes"/><duration>${dur}</duration><voice>${staff}</voice><staff>${staff}</staff></note>`
const chord = (root: string, kind: string, bass = '') =>
  `<harmony><root><root-step>${root}</root-step></root><kind>${kind}</kind>${bass}</harmony>`
const played = (staff: number, more = '') =>
  `<note>${pitch('G3')}<duration>6</duration><voice>${staff}</voice><type>half</type><dot/><staff>${staff}</staff>${more}</note>`
const attributes = (more = '') =>
  `<attributes><divisions>2</divisions><key><fifths>1</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time>${more}</attributes>`
const strings = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']
  .map(
    (s, i) =>
      `<staff-tuning line="${i + 1}"><tuning-step>${s[0]}</tuning-step><tuning-octave>${s[1]}</tuning-octave></staff-tuning>`,
  )
  .join('')

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
<work><work-title>Porch light</work-title></work>
<part-list><score-part id="P1"><part-name>Voice</part-name></score-part><score-part id="P2"><part-name>Guitar</part-name></score-part></part-list>
<part id="P1">
<measure number="0" implicit="yes">${attributes()}<direction><direction-type><words>Easy</words></direction-type><sound tempo="88"/></direction>${note('D4', 2)}</measure>
<measure number="1"><barline location="left"><repeat direction="forward"/></barline>
${chord('G', 'major')}${note('B4', 4)}${chord('D', 'dominant', '<bass><bass-step>F</bass-step><bass-alter>1</bass-alter></bass>')}${note('F#4', 2, '<notations><tied type="start"/></notations>')}</measure>
<measure number="2"><barline location="left"><ending number="1" type="start"/></barline>
${chord('E', 'minor-seventh')}${note('F#4', 2, '<notations><tied type="stop"/></notations>')}${note('G4', 4)}
<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
<measure number="3"><barline location="left"><ending number="2" type="start"/></barline>
${chord('C', 'major-seventh')}${note('G4', 4)}${note('G4', 2)}<barline location="right"><ending number="2" type="stop"/></barline></measure>
</part>
<part id="P2">
<measure number="0">${attributes(`<staves>2</staves><staff-details number="2"><staff-lines>6</staff-lines>${strings}</staff-details>`)}${rest(2, 1)}<backup><duration>2</duration></backup>${rest(2, 2)}</measure>
<measure number="1">${played(1)}<backup><duration>6</duration></backup>${played(2, '<notations><technical><string>3</string><fret>0</fret></technical></notations>')}</measure>
<measure number="2">${rest(6, 1)}</measure><measure number="3">${rest(6, 1)}</measure>
</part>
</score-partwise>`

const bytes = (text: string) => new TextEncoder().encode(text)
const file = (data: string | Uint8Array, name = 'tune') =>
  new File([typeof data === 'string' ? data : new Uint8Array(data)], name)

/** A zip whose files aren't squeezed. */
function zip(files: Record<string, string>) {
  const parts = Object.entries(files).flatMap(([name, text]) => {
    const [n, data] = [bytes(name), bytes(text)]
    const head = new DataView(new ArrayBuffer(30))
    head.setUint32(0, 0x04034b50, true)
    head.setUint16(4, 20, true)
    head.setUint32(18, data.length, true)
    head.setUint32(22, data.length, true)
    head.setUint16(26, n.length, true)
    return [new Uint8Array(head.buffer), n, data]
  })
  const end = [0x50, 0x4b, 5, 6, ...Array<number>(18).fill(0)]
  return new Uint8Array([...parts.flatMap((p) => [...p]), ...end])
}

const shape = (song: Song) => ({
  chords: song.bars.map((b) =>
    b.chords.map((c) => `${c.degree}${c.quality}${c.bass ? `/${c.bass}` : ''}@${c.at}`),
  ),
  order: playOrder(song.bars),
})

afterEach(() => vi.restoreAllMocks())

describe('readSongFile', () => {
  it('reads MusicXML: a pickup, chords with their basses, endings, and a part with tab', async () => {
    const song = await readSongFile(file(XML, 'porch.xml'))
    expect(song).toMatchObject({ title: 'Porch light', bpm: 88, key: { tonic: 'G', mode: 'major' } })
    expect(song.bars.map((b) => b.time)).toEqual([
      [3, 4],
      [3, 4],
      [3, 4],
      [3, 4],
    ])
    expect(shape(song)).toEqual({
      chords: [[], ['1maj@0', '57/7@1920'], ['6m7@0'], ['4maj7@0']],
      order: [0, 1, 2, 1, 3],
    })
    const [voice, guitar] = song.tracks
    expect(voice).toMatchObject({ name: 'Voice', kind: 'other' })
    expect(voice!.bars[0]!.map((b) => [b.at, b.notes.map((n) => n.note)])).toEqual([
      [0, []],
      [1920, ['D']],
    ])
    expect(voice!.bars[2]![0]!.notes).toEqual([
      { string: 0, fret: 0, midi: 66, note: 'F#', degree: '7', tech: [], tied: true },
    ])
    expect(guitar).toMatchObject({ name: 'Guitar', kind: 'strings', tuning: { id: 'standard' }, capo: 0 })
    expect(guitar!.bars[1]).toEqual([
      {
        at: 0,
        dur: 2880,
        value: 2,
        dots: 1,
        voice: 0,
        notes: [{ string: 3, fret: 0, midi: 55, note: 'G', degree: '1', tech: [] }],
      },
    ])
    expect(song.left).toBeUndefined()
  })

  it('finds the tempo and the notes however they are written', async () => {
    const bare = XML.replace(/<direction>.*?<\/direction>/, '<sound tempo="66"/>')
    expect((await readSongFile(file(bare))).bpm).toBe(66)
    // A quarter tone is heard as the nearest note.
    const bent = await readSongFile(file(XML.replace('<step>D</step>', '<step>D</step><alter>0.4</alter>')))
    expect(bent.tracks[0]!.bars[0]!.at(-1)!.notes[0]!.midi).toBe(62)
  })

  it('keeps no beat without a length, and no meter that would never end', async () => {
    // Raw durations, as transcribers write them: a 3rd of a tick between two quarters.
    const raw = (dur: number) => `<note>${pitch('E4')}<duration>${dur}</duration><voice>1</voice></note>`
    const line = [2880, 1, 2880, 2879, 2880].map(raw).join('')
    const song = await readSongFile(
      file(
        '<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1">' +
          `<measure number="1">${attributes().replace('>2<', '>2880<').replace('>3<', '>1000000000<')}${line}</measure></part></score-partwise>`,
      ),
    )
    expect(song.bars[0]!.time).toEqual([4, 4])
    expect(song.tracks[0]!.bars[0]!.map((b) => [b.at, b.dur])).toEqual([
      [0, 960],
      [960, 960],
      [1920, 960],
      [2880, 960],
    ])
  })

  it('reads UTF-16, and a compressed .mxl, which has no slash basses', async () => {
    const wide = new Uint8Array(new Uint16Array([0xfeff, ...[...XML].map((c) => c.charCodeAt(0))]).buffer)
    expect(shape(await readSongFile(file(wide)))).toEqual(shape(await readSongFile(file(XML))))
    const packed = zip({
      'META-INF/container.xml':
        '<?xml version="1.0"?><container><rootfiles><rootfile full-path="tune.xml"/></rootfiles></container>',
      'tune.xml': XML,
    })
    const song = await readSongFile(file(packed, 'tune.mxl'))
    expect(shape(song).chords[1]).toEqual(['1maj@0', '57@1920'])
    expect(song.left).toEqual([expect.stringContaining('Slash basses')])
  })

  it('reads a .gp file whatever it is called', async () => {
    const score = alphaTab.importer.ScoreLoader.loadAlphaTex('\\tempo 90 . \\ks A :4 5.6{ch "A7"} 5.6 7.5 r')
    const gp = new alphaTab.exporter.Gp7Exporter().export(score)
    const song = await readSongFile(file(gp, 'my riff.v2.txt'))
    expect(song).toMatchObject({ title: 'my riff.v2', bpm: 90, key: { tonic: 'A', mode: 'major' } })
    expect(shape(song).chords).toEqual([['17@0']])
  })

  it('says what to do about anything else, in one sentence of its own', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const why = (data: string | Uint8Array) =>
      readSongFile(file(data, 'song.gp')).then(
        () => 'read',
        (e: Error) => e.message,
      )
    const bad: [string | Uint8Array, RegExp][] = [
      ['', /empty/],
      ['%PDF-1.7 …', /a PDF/],
      ['ID3\u0004 …', /a recording/],
      [new Uint8Array([0xff, 0xfb, 0x90, 0x64]), /a recording/],
      ['RIFF1234WAVEfmt ', /a recording/],
      ['\0\0\0 ftypM4A ', /a recording/],
      ['MThd\0\0\0\u0006', /a MIDI file/],
      ['Verse: G C D', /can’t read that kind/],
      ['<!doctype html><title>Sign in</title>', /can’t read that kind/],
      ['RIFF1234WEBPVP8 ', /can’t read that kind/],
      [zip({ 'word/document.xml': '<w/>' }), /damaged or isn’t a song/],
      [`\u0018FICHIER GUITAR PRO v5.10${'\0'.repeat(9)}`, /damaged or isn’t a song/],
      [XML.slice(0, 900), /damaged or isn’t a song/],
      ['<score-partwise version="4.0"></score-partwise>', /damaged or isn’t a song/],
    ]
    for (const [data, say] of bad) {
      const message = await why(data)
      expect(message).toMatch(say)
      expect(message).toMatch(/^[^.!?]*: .*\.$/)
    }
    const big = file('<score-partwise>')
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
    await expect(readSongFile(big)).rejects.toThrow(/over 20 MB/)
    const gone = file('<score-partwise>')
    gone.slice = () =>
      ({ arrayBuffer: () => Promise.reject(new Error('NotReadableError')) }) as unknown as Blob
    await expect(readSongFile(gone)).rejects.toThrow(/didn’t open/)
  })
})
