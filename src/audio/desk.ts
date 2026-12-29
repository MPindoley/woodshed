// The transcription desk's sound: a recording he owns, a stretch of it round and round, slower at the same pitch.

/** A recording ready for the desk. */
export interface DeskAudio {
  /** Mono samples. */
  data: Float32Array
  rate: number
}

/** Decodes a file of his. Throws an error in plain words when it isn't a recording the browser can read. */
export const readRecording = (file: Blob): Promise<DeskAudio> =>
  Promise.reject(new Error(`Can't read this ${file.type || 'file'} yet.`))

/** The loudest point of each of `count` slices, 0 to 1, for the picture of the sound. */
export const peaks = (audio: DeskAudio, count: number, from = 0, to = audio.data.length / audio.rate) => (
  void [from, to],
  new Float32Array(count)
)
