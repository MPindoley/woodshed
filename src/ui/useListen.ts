import { useEffect, useRef, useState } from 'react'
import { checkNote, checkStrum, type Expected } from '../audio/check'
import { onNote, onStrum, useMic } from '../audio/mic'
import { music } from './music'

/**
 * While the mic is on, listen for any one of `voicings`: its notes one at a time, or a strum. `onPass` fires once
 * per `round` with the mean cents of the notes heard (none for a strum). Returns whether it is listening, the
 * latest message ("Heard it", "Right note, 12¢ sharp", "Heard G3, expected …", "Not sure, try again") and the
 * MIDI notes heard right so far. Notes and strums before `since` (audio-clock seconds, e.g. the end of a demo) are
 * not heard.
 */
export function useListen(
  voicings: Expected[][],
  round: number,
  onPass: (cents?: number) => void,
  since = -Infinity,
) {
  const listening = useMic((m) => m.status === 'on')
  const key = `${round}:${voicings.map((v) => v.map((n) => n.midi).join()).join('|')}`
  const [state, setState] = useState({ key: '', message: '', got: [] as number[] })
  const latest = useRef({ voicings, onPass, since })
  useEffect(() => {
    latest.current = { voicings, onPass, since }
  })
  useEffect(() => {
    const vs = latest.current.voicings
    if (!listening || !vs.length) return
    let got: number[] = []
    const cents: number[] = []
    let done = false
    let noteAt = -Infinity
    const show = (message: string) => setState({ key, message, got })
    const finish = (message: string, c?: number) => {
      done = true
      show(message)
      latest.current.onPass(c)
    }
    const offNote = onNote((n) => {
      if (done || n.t < latest.current.since) return
      noteAt = n.t
      const r = checkNote(n, vs, got)
      if (r.got.length > got.length) cents.push(n.cents)
      got = r.got
      if (r.pass) finish(r.message, cents.reduce((s, x) => s + x, 0) / cents.length)
      else show(r.message)
    })
    // A strum check only makes sense for chords; one-note answers go by the note check alone.
    const offStrum = !vs.some((v) => v.length > 1)
      ? () => {}
      : onStrum((s) => {
          if (done || s.t < latest.current.since) return
          const r = checkStrum(s.semis, vs)
          if (r.pass) finish(`${r.message} (strum match ${Math.round(r.score * 100)}%)`)
          // A single picked note also gets a strum check; when the note check already answered that pick, stay quiet.
          else if (noteAt < s.t) show(r.message)
        })
    return () => {
      offNote()
      offStrum()
    }
  }, [listening, key])
  const now = state.key === key ? state : { message: '', got: [] as number[] }
  return { listening, message: music(now.message), got: now.got }
}

export type Listen = ReturnType<typeof useListen>
