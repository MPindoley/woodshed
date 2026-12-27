import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { db, type OwnLick } from '../../data/db'
import { LICK_STEPS, passedSteps, type LickStep } from '../../practice/vocab'
import { lickNotes, lickPositions } from '../../theory/licks'
import { Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Panel, Segmented, Select, Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { LickList } from './LickList'
import { LickSteps } from './LickSteps'
import { Mutator } from './Mutator'
import { OwnLickForm } from './OwnLickForm'
import { fretSpan, isMinor, keyOptions, STEP_NAMES, STYLE_NAMES, TECHNIQUE_NAMES } from './plan'
import { useLicks } from './useLicks'

/** Where the lick view is: the lick's key, its position (a first fret; undefined = home) and its step. */
interface View {
  id: string
  tonic: string
  window?: number
  step: LickStep
}

/** The first of the five steps not passed yet (step 1 once all have). */
const nextStep = (id: string, attempts: Parameters<typeof passedSteps>[1]) => {
  const done = passedSteps(id, attempts)
  return LICK_STEPS.find((s) => !done.has(s)) ?? 'slow'
}

/**
 * The Vocabulary page: one lick at a time (its tab, degrees, neck and five steps), the mutator, and every lick in a
 * filterable list, with Matt's own licks added, edited and deleted here.
 */
export function Vocab() {
  const { licks, attempts, loaded, reload } = useLicks()
  const { capo } = useNeck()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<OwnLick | 'new' | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notation, setNotation] = useState(false)
  // Held here: a new key, position or step draws the page again, and the fold must not shut between two choices.
  const [placing, setPlacing] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const lick = licks.find((l) => l.id === params.get('lick')) ?? licks[0]!
  const [view, setView] = useState<View | null>(null)
  const fresh: View = { id: lick.id, tonic: lick.tonic, step: nextStep(lick.id, attempts) }
  // The opening step is fixed once the attempts are read, so passing a step doesn't jump the view on by itself.
  if (loaded && view?.id !== lick.id) setView(fresh)
  const here = view?.id === lick.id ? view : fresh
  const set = (patch: Partial<View>) => setView({ ...here, ...patch })
  const minor = isMinor(lick)
  const positions = useMemo(() => lickPositions(lick, here.tonic, capo), [lick, here.tonic, capo])
  const home = useMemo(() => lickNotes(lick, here.tonic, undefined, capo), [lick, here.tonic, capo])
  const homeAt = Math.min(...home.map((n) => n.fret))
  // A capo moved up past the chosen position: back to the home one.
  const at = positions.some((p) => p.window === here.window) ? here.window : undefined
  const notes = useMemo(() => lickNotes(lick, here.tonic, at, capo), [lick, here.tonic, at, capo])

  const pick = (id: string) => {
    setParams({ lick: id }, { replace: true })
    setView(null)
    setDeleting(false)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    top.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }
  // Back from the form: the lick's title at the top and in focus, once that lick is the one shown.
  const arrive = useRef('')
  useEffect(() => {
    if (editing || arrive.current !== lick.id) return
    arrive.current = ''
    top.current?.scrollIntoView({ block: 'start' })
    top.current?.focus({ preventScroll: true })
  })
  const saved = async (own: OwnLick) => {
    await reload()
    arrive.current = own.id
    setEditing(null)
    pick(own.id)
  }
  const remove = async () => {
    await db.licks.delete(lick.id).catch((e) => console.warn('Could not delete the lick', e))
    await reload()
    setParams({}, { replace: true })
    setDeleting(false)
  }

  if (editing)
    return (
      <Page title="Vocabulary">
        <OwnLickForm
          initial={editing === 'new' ? undefined : editing}
          onSaved={(own) => void saved(own)}
          onCancel={() => {
            arrive.current = lick.id
            setEditing(null)
          }}
        />
      </Page>
    )

  const where = at ?? homeAt
  const frame = (content: ReactNode, board: ReactNode) => (
    <Page title="Vocabulary" board={board}>
      <div ref={top} tabIndex={-1} className="flex scroll-mt-20 flex-col gap-1">
        <p className="text-2xl font-extrabold wrap-anywhere">{lick.title}</p>
        <p className="text-lg text-muted">
          {lick.own ? 'Yours · ' : ''}
          {STYLE_NAMES[lick.style]} · fits <NumberLabel label={lick.fits} /> · difficulty {lick.difficulty}
          {lick.techniques.length > 0 &&
            ` · ${lick.techniques.map((t) => TECHNIQUE_NAMES[t].toLowerCase()).join(', ')}`}
        </p>
      </div>
      {content}
      <Disclosure
        label="Key and position"
        open={placing}
        onToggle={setPlacing}
        summary={`${music(here.tonic)} ${minor ? 'minor' : 'major'} · frets ${fretSpan(notes, capo, where)}${notation ? ' · notation' : ''}`}
      >
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <Select
            label="Key"
            value={here.tonic}
            options={keyOptions(minor).map((k) => [k, `${music(k)} ${minor ? 'minor' : 'major'}`] as const)}
            onChange={(tonic) => set({ tonic, window: undefined })}
          />
          <Select
            label="Position"
            value={where}
            options={positions.map(
              (p) =>
                [
                  p.window,
                  `Frets ${fretSpan(p.notes, capo, p.window)}${p.window === homeAt ? ' (home)' : ''}`,
                ] as const,
            )}
            onChange={(w) => set({ window: w === homeAt ? undefined : w })}
          />
        </div>
        <Segmented
          label="Step"
          value={here.step}
          options={LICK_STEPS.map((s, i) => [s, `${i + 1} ${STEP_NAMES[i]}`] as const)}
          onChange={(step) => set({ step })}
        />
        <Toggle label="Standard notation under the tab" checked={notation} onChange={setNotation} />
      </Disclosure>
      {lick.own && (
        <div className="flex flex-wrap items-center gap-2">
          {deleting ? (
            <>
              <p className="w-full text-lg font-extrabold wrap-anywhere">
                Delete “{lick.title}”? Its saved steps stay in your history.
              </p>
              <Button onClick={() => void remove()}>Delete</Button>
              <Button onClick={() => setDeleting(false)}>Keep it</Button>
            </>
          ) : (
            <>
              <Button onClick={() => setEditing(lick as OwnLick)}>Edit your lick</Button>
              <Button variant="ghost" onClick={() => setDeleting(true)}>
                Delete
              </Button>
            </>
          )}
        </div>
      )}
      <Panel title="Mutate it">
        <Mutator
          key={`${lick.id} ${here.tonic} ${at}`}
          lick={lick}
          notes={notes}
          tonic={here.tonic}
          onSaved={() => void reload()}
        />
      </Panel>
      <Panel title="Licks">
        <Button className="self-start" onClick={() => setEditing('new')}>
          Add a lick
        </Button>
        <LickList licks={licks} attempts={attempts} current={lick.id} onPick={pick} />
      </Panel>
    </Page>
  )
  return (
    <LickSteps
      lick={lick}
      step={here.step}
      tonic={here.tonic}
      window={at}
      notation={notation}
      frame={frame}
      onDone={() =>
        set({ step: LICK_STEPS[Math.min(LICK_STEPS.indexOf(here.step) + 1, LICK_STEPS.length - 1)]! })
      }
    />
  )
}
