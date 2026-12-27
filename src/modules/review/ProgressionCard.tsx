import { useState } from 'react'
import { STYLES } from '../../audio/styles'
import { parseNashville, realize } from '../../theory/numbers'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { ChartLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useBacking } from '../harmony/useBacking'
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
      <DrillCard
        drill={drill}
        tally={false}
        hint="Listen, name the numbers, then show the answer."
        prompt={`Four bars in ${music(props.tonic)}, from 1: what are the numbers?`}
        answer={
          <>
            <ChartLabel text={chords.map((c) => c.number).join(' ')} /> ·{' '}
            {music(chords.map((c) => c.symbol).join(' '))}
          </>
        }
      />
      <div>
        <Button icon={<Icon name={playing ? 'stop' : 'play'} />} onClick={() => setPlaying(!playing)}>
          {playing ? 'Stop the band' : 'Play it again'}
        </Button>
      </div>
    </Page>
  )
}
