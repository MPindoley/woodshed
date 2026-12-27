import { useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { CALL_LEVELS } from '../../theory/phrases'
import { parallelMinor } from '../../theory/scales'
import { Actions, Button, Check } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Marker } from '../../ui/DegreeChip'
import { Stepper } from '../../ui/Engraving'
import { Select, Toggle } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Controls, Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { BpmControl } from '../rhythm/parts'
import { usePedal } from '../today/running'
import { useEar, type CallStyle } from './store'
import { useCall, type Answer } from './useCall'

const SECTIONS = {
  '-1': 'Here is home',
  0: 'Listen',
  1: 'Sing it back',
  2: 'Listen again',
  3: 'Play it back',
} as const
const STEPS = ['Call', 'Sing back', 'Call again', 'Play back']
const STYLE_IDS: CallStyle[] = ['pop', 'funk', 'ballad', 'country']
const SCALES = [
  ['minor-pentatonic', 'Minor pentatonic'],
  ['major-pentatonic', 'Major pentatonic'],
] as const

function AnswerRow({ title, answer, reveal }: { title: string; answer?: Answer; reveal: boolean }) {
  if (!answer) return null
  const { score, phrase } = answer
  const timed = score.notes.filter((n) => n.ms !== null).map((n) => Math.abs(n.ms!))
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <Verdict
        // The mic can pass an answer, never fail it.
        kind={score.meanMs !== null && score.pitch === score.notes.length ? 'pass' : 'unsure'}
        title={`${title}: ${score.meanMs === null ? 'nothing heard' : `${score.pitch} of ${score.notes.length} notes`}`}
        detail={
          timed.length
            ? `timing ±${Math.round(timed.reduce((a, b) => a + b, 0) / timed.length)} ms`
            : 'not sure, try again'
        }
      />
      <ol className="flex flex-wrap gap-x-5 gap-y-3" aria-label={`${title}, note by note`}>
        {score.notes.map((n, i) => (
          <li key={i} className="flex min-w-14 flex-col items-center gap-0.5">
            <span className="flex items-center gap-1.5 text-2xl font-extrabold">
              {reveal && <Marker degree={phrase[i]!.degree} />}
              {reveal ? music(phrase[i]!.degree) : '·'}
            </span>
            <span className="flex h-5 items-center text-sm text-muted">
              {n.pitch === null ? (
                'not heard'
              ) : n.pitch ? (
                <Check className="size-4 text-ink" />
              ) : (
                'other note'
              )}
            </span>
            {n.ms !== null && (
              <span className="text-sm text-muted">
                {Math.abs(n.ms) <= 5 ? 'on time' : `${Math.abs(n.ms)} ms ${n.ms < 0 ? 'early' : 'late'}`}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Call and response: hear a phrase, sing it back, hear it again, play it back. */
export function CallTab(props: {
  tonic: string
  header: ReactNode
  /** The page's own settings (the key), folded under the drill with these; `summary` names them. */
  options?: ReactNode
  summary?: string
  /** Today: the tempo ladder's tempo and its setter, in place of the page's own; and start on mount. */
  tempo?: { bpm: number; set: (bpm: number) => void }
  /** Call and sing back only, no played answer (the re-entry check's Sing-match). */
  sungOnly?: boolean
}) {
  const { header, options, summary, tempo, sungOnly } = props
  const e = useEar()
  const tonic = e.callScale === 'minor-pentatonic' ? parallelMinor(props.tonic) : props.tonic
  const [playing, setPlaying] = useState(!!tempo)
  const bpm = tempo?.bpm ?? e.callBpm
  const { section, answers, mic } = useCall(playing, {
    tonic,
    level: e.callLevel,
    scale: e.callScale,
    style: e.callStyle,
    bpm,
    repeat: e.repeat,
    sungOnly,
  })
  useKeys({ ' ': () => setPlaying((p) => !p), ArrowRight: () => setPlaying((p) => !p) })
  usePedal(undefined, playing ? 'Stop' : 'Start')
  const hint =
    section === null
      ? `A drum groove at ${bpm} bpm; the count-in plays ${music(tonic)}, home.`
      : section === -1
        ? 'Count-in. This note is home.'
        : mic
          ? 'Any octave counts. Use headphones, so the mic hears you and not the call.'
          : `${sungOnly ? 'Sing' : 'Sing and play'} along. Turn the mic on to score your answers.`
  return (
    <Page title="Ear">
      {header}
      <section aria-label="Call and response" className="flex flex-col gap-5">
        <Stepper
          steps={sungOnly ? STEPS.slice(0, 2) : STEPS}
          current={section ?? -1}
          label="Steps of the cycle"
        />
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="text-display font-extrabold">{section === null ? 'Ready' : SECTIONS[section]}</p>
          <p className="text-lg text-muted">{hint}</p>
        </div>
        <Actions>
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            className="phone:col-start-2"
            onClick={() => setPlaying(!playing)}
          >
            {playing ? 'Stop' : 'Start'}
          </Button>
        </Actions>
        {/* Without the mic nothing is scored, so "nothing heard" would only be noise. */}
        {mic && (
          <Status aria-atomic={false} className="flex flex-col gap-5">
            <AnswerRow
              title="Sung"
              answer={answers.sing}
              reveal={!!sungOnly || answers.play?.phrase === answers.sing?.phrase}
            />
            <AnswerRow title="Played" answer={answers.play} reveal />
          </Status>
        )}
      </section>
      <MicOff>With the mic on, it scores your answers: the notes, any octave, and the timing.</MicOff>
      <Disclosure
        summary={[
          summary,
          `level ${e.callLevel}`,
          SCALES.find(([id]) => id === e.callScale)![1].toLowerCase(),
          `${bpm} bpm`,
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <Controls>
          {options}
          <Select
            label="Level"
            value={e.callLevel}
            options={CALL_LEVELS.map((l, i) => [i + 1, `${i + 1}: ${l.name}`] as const)}
            onChange={(callLevel) => e.set({ callLevel })}
          />
          <Select
            label="Notes from"
            value={e.callScale}
            options={SCALES}
            onChange={(callScale) => e.set({ callScale })}
          />
          <Select
            label="Groove"
            value={e.callStyle}
            options={STYLE_IDS.map((id) => [id, STYLES[id].name] as const)}
            onChange={(callStyle) => e.set({ callStyle })}
          />
        </Controls>
        <BpmControl bpm={bpm} onChange={tempo?.set ?? ((callBpm) => e.set({ callBpm }))} />
        <Toggle label="Repeat the phrase" checked={e.repeat} onChange={(repeat) => e.set({ repeat })} />
      </Disclosure>
    </Page>
  )
}
