import { useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { CALL_LEVELS } from '../../theory/phrases'
import { Select, Toggle } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { BpmControl, PlayButton } from '../rhythm/parts'
import { useEar, type CallStyle } from './store'
import { useCall, type Answer } from './useCall'

const SECTIONS = {
  '-1': 'Count-in: here is home',
  0: 'Listen',
  1: 'Sing it back',
  2: 'Listen again',
  3: 'Play it back',
} as const
const STYLE_IDS: CallStyle[] = ['pop', 'funk', 'ballad', 'country']

function AnswerRow({ title, answer, reveal }: { title: string; answer?: Answer; reveal: boolean }) {
  if (!answer) return null
  const { score, phrase } = answer
  return (
    <div className="flex flex-col gap-2">
      <p className="text-lg">
        <span className="font-semibold">{title}:</span>{' '}
        {score.meanMs === null
          ? 'nothing heard'
          : `${score.pitch} of ${score.notes.length} notes · ${score.onTime} on time`}
      </p>
      <ol className="flex flex-wrap gap-2" aria-label={`${title}, note by note`}>
        {score.notes.map((n, i) => (
          <li key={i} className="flex min-w-16 flex-col items-center rounded-md border border-line px-2 py-1">
            <span className="text-xl font-semibold tabular-nums">{reveal ? phrase[i]!.degree : '·'}</span>
            <span className="text-sm">{n.pitch === null ? '– missed' : n.pitch ? '✓ note' : '✗ note'}</span>
            {n.ms !== null && (
              <span className="text-sm tabular-nums text-muted">
                {Math.abs(n.ms) <= 5 ? 'on' : `${Math.abs(n.ms)} ms ${n.ms < 0 ? 'early' : 'late'}`}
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
  /** Today: the tempo ladder's tempo and its setter, in place of the page's own; and start on mount. */
  tempo?: { bpm: number; set: (bpm: number) => void }
}) {
  const { tonic, header, tempo } = props
  const e = useEar()
  const [playing, setPlaying] = useState(!!tempo)
  const bpm = tempo?.bpm ?? e.callBpm
  const { section, answers, mic } = useCall(playing, {
    tonic,
    level: e.callLevel,
    scale: e.callScale,
    style: e.callStyle,
    bpm,
    repeat: e.repeat,
  })
  useKeys({ ' ': () => setPlaying((p) => !p), ArrowRight: () => setPlaying((p) => !p) })
  return (
    <Page title="Ear">
      {header}
      <Controls>
        <PlayButton playing={playing} onClick={() => setPlaying(!playing)} />
        <Select
          label="Level"
          value={e.callLevel}
          options={CALL_LEVELS.map((l, i) => [i + 1, `${i + 1}: ${l.name}`] as const)}
          onChange={(callLevel) => e.set({ callLevel })}
        />
        <Select
          label="Notes from"
          value={e.callScale}
          options={[
            ['minor-pentatonic', 'Minor pentatonic'],
            ['major-pentatonic', 'Major pentatonic'],
          ]}
          onChange={(callScale) => e.set({ callScale })}
        />
        <Select
          label="Groove"
          value={e.callStyle}
          options={STYLE_IDS.map((id) => [id, STYLES[id].name] as const)}
          onChange={(callStyle) => e.set({ callStyle })}
        />
        <BpmControl bpm={bpm} onChange={tempo?.set ?? ((callBpm) => e.set({ callBpm }))} />
        <Toggle label="Repeat the phrase" checked={e.repeat} onChange={(repeat) => e.set({ repeat })} />
      </Controls>
      <section
        aria-label="Call and response"
        className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5"
      >
        <p className="text-3xl font-semibold" aria-live="polite">
          {section === null ? 'Press Space to start the groove.' : SECTIONS[section]}
        </p>
        <p className="text-base text-muted">
          {mic
            ? 'Use headphones, so the mic hears you and not the call. Any octave counts; timing uses your latency calibration.'
            : 'Turn the mic on (top right) to score your answers.'}
        </p>
        <AnswerRow
          title="Sung"
          answer={answers.sing}
          reveal={answers.play?.phrase === answers.sing?.phrase}
        />
        <AnswerRow title="Played" answer={answers.play} reveal />
      </section>
    </Page>
  )
}
