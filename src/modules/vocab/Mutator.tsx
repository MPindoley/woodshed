import { useMemo, useState } from 'react'
import { db, NOT_SAVING, type OwnLick } from '../../data/db'
import { formatTab, type Lick, type LickNote } from '../../theory/licks'
import { displace, invert, retarget, truncate } from '../../theory/mutate'
import { diatonicChords } from '../../theory/numbers'
import { Button } from '../../ui/Button'
import { Segmented, Select } from '../../ui/Field'
import { useNeck } from '../../ui/settings'
import { Status, Verdict } from '../../ui/Verdict'
import { LickTab } from './LickTab'
import { isMinor, targetBpm, techniquesOf } from './plan'
import { useLickPlayer } from './useLickPlayer'

const KINDS = [
  ['eighth', 'An 8th later'],
  ['beat', 'A beat later'],
  ['invert', 'Upside down'],
  ['first', 'First half'],
  ['last', 'Last half'],
  ['chord', 'Another chord'],
] as const
type Kind = (typeof KINDS)[number][0]

/**
 * New licks from this one (`mutate.ts`): displaced, upside down, cut in half or moved onto another chord of the key.
 * Each shows as tab, plays, and can be kept as one of Matt's own licks.
 */
export function Mutator({
  lick,
  notes,
  tonic,
  onSaved,
}: {
  lick: Lick
  /** The lick as shown: in the chosen key and position. */
  notes: LickNote[]
  tonic: string
  onSaved: (own: OwnLick) => void
}) {
  const perBeat = lick.perBeat ?? 4
  const { capo } = useNeck()
  const [kind, setKind] = useState<Kind>('eighth')
  const [chordAt, setChordAt] = useState(1)
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null)
  const player = useLickPlayer()
  const chords = useMemo(
    () => diatonicChords({ tonic, mode: isMinor(lick) ? 'minor' : 'major' }, true),
    [tonic, lick],
  )
  const target = chords[chordAt] ?? chords[0]!
  const onsets = new Set(notes.map((n) => n.at)).size
  const result = useMemo(() => {
    const half = Math.max(1, Math.ceil(onsets / 2))
    if (kind === 'eighth') return displace(notes, perBeat === 4 ? 2 : 1)
    if (kind === 'beat') return displace(notes, perBeat)
    if (kind === 'invert') return invert(notes, tonic, lick.scale, capo)
    if (kind === 'first') return truncate(notes, half, 'start', perBeat)
    if (kind === 'last') return truncate(notes, half, 'end', perBeat)
    return retarget(notes, tonic, target, lick.scale, capo)
  }, [kind, notes, perBeat, tonic, lick.scale, onsets, target, capo])
  const name = KINDS.find(([k]) => k === kind)![1].toLowerCase()

  const save = async () => {
    let tab: string
    try {
      tab = formatTab(result, perBeat)
    } catch (e) {
      return setSaid({
        ok: false,
        text: `${e instanceof Error ? e.message : String(e)} It still plays and shows here; another key or mutation may fit.`,
      })
    }
    const own: OwnLick = {
      id: `own-${Date.now()}`,
      title: `${lick.title}, ${kind === 'chord' ? `on ${target.symbol}` : name}`,
      style: lick.style,
      tonic,
      scale: lick.scale,
      tab,
      ...(lick.perBeat && { perBeat: lick.perBeat }),
      techniques: techniquesOf(result),
      fits: kind === 'chord' ? target.number : lick.fits,
      difficulty: lick.difficulty,
      stage: 7,
      own: true,
      time: Date.now(),
    }
    try {
      await db.licks.put(own)
      setSaid({ ok: true, text: `Saved as “${own.title}” in your licks.` })
      onSaved(own)
    } catch (e) {
      console.warn('Could not save the lick', e)
      setSaid({ ok: false, text: `Couldn’t save it. ${NOT_SAVING}` })
    }
  }
  const pick = (k: Kind) => {
    player.stop()
    setSaid(null)
    setKind(k)
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented label="Mutation" value={kind} options={KINDS} onChange={pick} />
      {kind === 'chord' && (
        <div className="max-w-xs">
          <Select
            label="Land on"
            value={chordAt}
            options={chords.map((c, i) => [i, `${c.number}  ${c.symbol}`] as const)}
            onChange={(i) => {
              setSaid(null)
              setChordAt(i)
            }}
          />
        </div>
      )}
      <LickTab
        notes={result}
        perBeat={perBeat}
        current={player.step}
        label={`${lick.title}, ${name}, as tab`}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            player.playing
              ? player.stop()
              : player.play({
                  steps: Math.max(...result.map((n) => n.at + n.dur)),
                  sec: 60 / ((targetBpm(lick) * 3) / 4) / perBeat,
                  perBeat,
                  notes: result,
                  click: true,
                })
          }
        >
          {player.playing ? 'Stop' : 'Hear it at 75%'}
        </Button>
        <Button onClick={() => void save()}>Save as my lick</Button>
      </div>
      <Status>
        {said &&
          (said.ok ? <Verdict kind="pass" title={said.text} /> : <p className="text-base">✗ {said.text}</p>)}
      </Status>
    </div>
  )
}
