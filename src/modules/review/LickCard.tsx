import { useEffect, useMemo, useRef } from 'react'
import { lickNotes, type Lick } from '../../theory/licks'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'
import { LickNeck, LickTab } from '../vocab/LickTab'
import { expectedNotes, lickTonic, targetBpm } from '../vocab/plan'
import { useFollow, useLickPlayer } from '../vocab/useLickPlayer'

/**
 * A learned lick's review card: it plays at tempo, Matt plays it back (the mic can pass it, following the notes in
 * order); ← shows the tab, a second ← is missed, → got it.
 */
export function LickCard(props: { lick: Lick; tonic: string; onNext: (ok: boolean) => void }) {
  const { lick } = props
  const tonic = lickTonic(lick, props.tonic)
  const { capo } = useNeck()
  const notes = useMemo(() => lickNotes(lick, tonic, undefined, capo), [lick, tonic, capo])
  const perBeat = lick.perBeat ?? 4
  const player = useLickPlayer()
  const hear = () =>
    player.play({
      steps: Math.max(...notes.map((n) => n.at + n.dur)),
      sec: 60 / targetBpm(lick) / perBeat,
      perBeat,
      notes,
    })
  const drill = useDrill(props.onNext, () => {}, {
    exercise: 'review-lick',
    item: `${lick.title} in ${tonic}`,
  })
  const expected = useMemo(() => expectedNotes(notes), [notes])
  const f = useFollow(expected, String(drill.turn), () => drill.pass())
  // Heard once as the card comes up.
  const played = useRef(false)
  useEffect(() => {
    if (played.current) return
    played.current = true
    hear()
  })
  return (
    <Page
      title="Review"
      board={
        <LickNeck
          notes={drill.revealed ? notes : []}
          step={player.step}
          label={drill.revealed ? `${lick.title} in ${tonic}` : 'Play it back by ear'}
        />
      }
    >
      <StandardTuning />
      <DrillCard
        drill={drill}
        tally={false}
        prompt={`“${lick.title}”: play it back`}
        detail={`In ${music(tonic)}, by ear`}
        listen={{ listening: f.listening, message: f.message, got: [] }}
        playHint="Play it back as you heard it: the mic follows the notes in order."
        answer={music(notes.map((n) => n.degree).join(' '))}
      />
      {drill.revealed && (
        <LickTab notes={notes} perBeat={perBeat} current={player.step} label={`${lick.title} as tab`} />
      )}
      <div>
        <Button icon={<Icon name="play" />} onClick={hear}>
          Play it again
        </Button>
      </div>
    </Page>
  )
}
