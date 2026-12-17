import { useState } from 'react'
import { STYLES } from '../../audio/styles'
import { parseNashville, realize } from '../../theory/numbers'
import { Controls, Page } from '../../ui/Page'
import { useBacking } from '../harmony/useBacking'
import { PlayButton } from '../rhythm/parts'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'

const ON = { drums: false, bass: false, keys: false }

/** A progression card: four bars on the band (playing from the start); ← shows the numbers, → got it. */
export function ProgressionCard(props: { tonic: string; text: string; onNext: (ok: boolean) => void }) {
  const [playing, setPlaying] = useState(true)
  const chords = realize(parseNashville(props.text), props.tonic)
  useBacking(playing, {
    bars: chords.map((c) => [c]),
    style: STYLES.pop,
    bpm: STYLES.pop.bpm,
    mute: ON,
  })
  const drill = useDrill(props.onNext, () => {}, {
    exercise: 'review-progression',
    item: `${props.text} in ${props.tonic}`,
  })
  return (
    <Page title="Review">
      <Controls>
        <PlayButton playing={playing} onClick={() => setPlaying(!playing)} />
      </Controls>
      <DrillCard
        drill={drill}
        prompt={`Four bars in ${props.tonic}, from 1: what are the numbers?`}
        answer={`${chords.map((c) => c.number).join(' ')} · ${chords.map((c) => c.symbol).join(' ')}`}
      />
    </Page>
  )
}
