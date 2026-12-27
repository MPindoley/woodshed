import { useMemo, type ReactNode } from 'react'
import { Fretboard } from '../../fretboard/Fretboard'
import { TabStaff, type TabCol } from '../../fretboard/TabStaff'
import { REP_BARS } from '../../practice/adaptive'
import { COMPING, overCapo, patternNotes, shapeNotes, type CompStep } from '../../practice/comping'
import { TUNINGS } from '../../theory/fretboard'
import { stringFrets } from '../../theory/voicings'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Panel, Select, Toggle } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { useNeck } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { BpmControl, TimingStrip } from './parts'
import { clampBpm, useRhythm } from './store'
import { useComp } from './useComp'

const KIND = {
  chords: 'top-string chords',
  'double-stops': 'double stops',
  'single-notes': 'single-note line',
}

/** The shape in hand at step `i`: the last one strummed or scratched (a rest keeps holding it). */
const heldAt = (steps: CompStep[], i: number) => {
  for (let k = i; k > i - steps.length; k--) {
    const s = steps[(k + steps.length) % steps.length]!.shape
    if (s) return s
  }
}

/**
 * Comping patterns against the click: the pattern as tab with its pick strokes, its shapes on the neck, a demo on
 * the pluck (←), and 8-bar reps the mic scores (→), saved as `rhythm-comp-<id>`.
 */
export function CompTab({
  frame,
  onHit,
}: {
  frame: (content: ReactNode, board: ReactNode) => ReactNode
  onHit: (ms: number) => void
}) {
  const { comp, compBpm: bpm, motionBackbeat: backbeat, set } = useRhythm()
  const { capo } = useNeck()
  const p = useMemo(() => overCapo(COMPING.find((x) => x.id === comp) ?? COMPING[0]!, capo), [comp, capo])
  const c = useComp(p, bpm, backbeat, onHit)
  const { mode, setMode, steps, step } = c
  const reps = () => setMode((m) => (m === 'reps' ? 'idle' : 'reps'))
  const demo = () => setMode((m) => (m === 'demo' ? 'idle' : 'demo'))
  useKeys({
    ' ': reps,
    ArrowRight: reps,
    ArrowLeft: demo,
    ArrowUp: () => useRhythm.setState((s) => ({ compBpm: clampBpm(s.compBpm + 1) })),
    ArrowDown: () => useRhythm.setState((s) => ({ compBpm: clampBpm(s.compBpm - 1) })),
  })

  const cols: TabCol[] = steps.map((s, i) => {
    const notes = s.shape ? shapeNotes(p.shapes[s.shape]!) : []
    return {
      stroke: i % 2 ? 'up' : 'down',
      rest: s.stroke === 'rest',
      notes:
        s.stroke === 'rest'
          ? []
          : notes.map((n) => ({ string: n.string, text: s.stroke === 'mute' ? 'x' : String(n.fret - capo) })),
    }
  })
  // Idle, the first chord stands for the pattern: one root at a time, so one color keeps one interval.
  const held = step === null ? steps.find((s) => s.shape)!.shape! : heldAt(steps, step)!
  const shape = p.shapes[held]!
  const now = shapeNotes(shape)
  const ghosts = patternNotes(p).filter((n) => !now.some((m) => m.string === n.string && m.fret === n.fret))
  const [latest, ...older] = c.reps

  const content = (
    <>
      <StandardTuning />
      <section aria-label="Comping pattern" className="flex flex-col gap-4">
        <div className="max-w-sm">
          <Select
            label="Pattern"
            value={p.id}
            options={COMPING.map((x) => [x.id, x.title] as const)}
            onChange={(id) => {
              // A new pattern stops whatever was running.
              setMode('idle')
              set({ comp: id, compBpm: COMPING.find((x) => x.id === id)!.bpm })
            }}
          />
        </div>
        <p className="text-2xl font-extrabold">
          {music(p.chord)}
          <span className="font-normal text-muted">
            {' '}
            · {KIND[p.kind]}
            {p.swing && ` · swing ${p.swing}%`}
          </span>
        </p>
      </section>
      <div className="flex flex-col gap-4">
        <p className="min-h-8 text-2xl font-extrabold" aria-live="polite">
          {mode === 'reps' && c.bar !== null
            ? `Rep ${(c.reps[0]?.n ?? 0) + 1} · bar ${c.bar} of ${REP_BARS}`
            : mode === 'demo'
              ? 'Listen: the demo loops until you stop it'
              : 'Stopped'}
        </p>
        <BpmControl size="lg" bpm={bpm} onChange={(v) => set({ compBpm: v })} />
        <Actions>
          <Button kbd="ArrowLeft" size="lg" onClick={demo}>
            {mode === 'demo' ? 'Stop demo' : 'Hear it'}
          </Button>
          <Button variant="primary" kbd="ArrowRight" size="lg" onClick={reps}>
            {mode === 'reps' ? 'Stop' : 'Start reps'}
          </Button>
        </Actions>
        <p className="max-w-3xl text-lg">
          <b className="font-extrabold">How:</b> {p.line}
        </p>
      </div>
      {/* The tab follows the actions, so Start is on a phone's first screen. */}
      <div className="flex flex-col gap-4">
        <TabStaff
          cols={cols}
          current={mode === 'idle' ? null : step}
          label={`${p.title} as tab, one 16th per column`}
        />
        <p className="text-base text-muted">
          Numbers are frets, x a muted scratch; a faint arrow is a rest, the pick swinging past the strings.
        </p>
      </div>
      {/* Calibrated, the page's rush-and-drag histogram shows every hit. */}
      {c.micOn ? (
        !c.calibrated && <TimingStrip offsets={c.offsets} calibrated={false} onClear={c.clear} />
      ) : (
        <MicOff>Turn the mic on to score the reps. The click and the demo run without it.</MicOff>
      )}
      <Status aria-atomic={false}>
        {latest && (
          <Panel title="Reps">
            <Verdict
              kind={latest.clean ? 'pass' : 'unsure'}
              title={`Rep ${latest.n} at ${latest.bpm} bpm`}
              detail={latest.line}
            />
            {older.length > 0 && (
              <ul className="flex flex-col gap-1 text-base text-muted">
                {older.map((r) => (
                  <li key={r.n}>
                    Rep {r.n} at {r.bpm} bpm: {r.line}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </Status>
      <Disclosure label="Click options" summary={backbeat ? 'click on 2 and 4' : 'click on every beat'}>
        <Toggle
          label="Click on 2 and 4 only"
          checked={backbeat}
          onChange={(v) => set({ motionBackbeat: v })}
        />
      </Disclosure>
    </>
  )
  const board = (
    <Fretboard
      notes={now}
      ghosts={ghosts}
      tuning={TUNINGS.standard}
      label={`${p.title}: ${music(shape.name)} on the neck`}
      caption={`${music(shape.name)} · ${stringFrets([now], capo)}`}
    />
  )
  return frame(content, board)
}
