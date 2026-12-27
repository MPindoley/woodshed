import { Note } from 'tonal'
import { useEffect, useMemo, useRef, useState } from 'react'
import { db, NOT_SAVING, type OwnLick } from '../../data/db'
import { misnamedLine, parseTab, type LickStyle, type LickTechnique } from '../../theory/licks'
import { parseNashville } from '../../theory/numbers'
import { SCALES, type ScaleId } from '../../theory/scales'
import { Button, Chip } from '../../ui/Button'
import { Segmented, Select, TextInput } from '../../ui/Field'
import { music } from '../../ui/music'
import { SCALE_OPTIONS } from '../../ui/options'
import { useNeck } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { LickTab } from './LickTab'
import { keyOptions, STYLE_NAMES, TECHNIQUE_NAMES, techniquesOf } from './plan'

const BLANK = ['e', 'B', 'G', 'D', 'A', 'E'].map((n) => `${n}|${'-'.repeat(48)}|`).join('\n')
const errorOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * Add or edit one of Matt's own licks: tab typed in the grid's own format, read as he types (errors name the line
 * and column), with its key, scale, style, the chord it fits, difficulty and techniques (taken from the tab's marks
 * until he changes them). Saved to `db.licks`.
 */
export function OwnLickForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: OwnLick
  onSaved: (lick: OwnLick) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [tab, setTab] = useState(initial?.tab ?? BLANK)
  const [scale, setScale] = useState<ScaleId>(initial?.scale ?? 'minor-pentatonic')
  const [tonic, setTonic] = useState(initial?.tonic ?? 'A')
  const [style, setStyle] = useState<LickStyle>(initial?.style ?? 'blues')
  const [perBeat, setPerBeat] = useState<3 | 4>(initial?.perBeat ?? 4)
  const [fits, setFits] = useState(initial?.fits ?? '1')
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(initial?.difficulty ?? 1)
  // Null: follow the tab's marks.
  const [chosen, setChosen] = useState<LickTechnique[] | null>(initial ? [...initial.techniques] : null)
  const [failed, setFailed] = useState(false)
  const { capo } = useNeck()
  // It opens from the end of a long page: start at its own top.
  const head = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    head.current?.scrollIntoView({ block: 'start' })
    head.current?.focus({ preventScroll: true })
  }, [])
  const minor = SCALES[scale].tonic === 'minor'
  const keys = keyOptions(minor)

  const parsed = useMemo(() => {
    try {
      return { notes: parseTab(tab, tonic, scale), error: '' }
    } catch (e) {
      return { notes: null, error: errorOf(e) }
    }
  }, [tab, tonic, scale])
  const tabError = parsed.error || misnamedLine(tab)
  let fitsError = fits.trim() ? '' : 'Name the chord it fits as a number: 1, 17, 1-7, 4.'
  try {
    if (!fitsError) parseNashville(fits)
  } catch (e) {
    fitsError = errorOf(e)
  }
  const techniques = chosen ?? (parsed.notes ? techniquesOf(parsed.notes) : [])
  const ready = !tabError && !fitsError && title.trim()

  const save = async () => {
    if (!ready) return
    const lick: OwnLick = {
      id: initial?.id ?? `own-${Date.now()}`,
      title: title.trim(),
      style,
      tonic,
      scale,
      tab,
      ...(perBeat === 3 && { perBeat }),
      techniques,
      fits: fits.trim(),
      difficulty,
      stage: 7,
      own: true,
      time: initial?.time ?? Date.now(),
    }
    try {
      await db.licks.put(lick)
      onSaved(lick)
    } catch (e) {
      console.warn('Could not save the lick', e)
      setFailed(true)
    }
  }
  const toggle = (t: LickTechnique) =>
    setChosen(techniques.includes(t) ? techniques.filter((x) => x !== t) : [...techniques, t])

  return (
    <section aria-label={initial ? 'Edit your lick' : 'Add a lick'} className="flex flex-col gap-5">
      <p ref={head} tabIndex={-1} className="scroll-mt-20 text-2xl font-extrabold">
        {initial ? 'Edit your lick' : 'Add a lick'}
      </p>
      <StandardTuning />
      <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
        Tab: six lines, high E first, 3 characters a step{capo > 0 && ', frets counted from the nut'}
        <textarea
          value={tab}
          onChange={(e) => setTab(e.target.value)}
          rows={6}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="rounded-sm border border-rule bg-bg p-3 font-mono text-base leading-snug text-ink hover:border-ink"
        />
      </label>
      <div className="min-h-7" role="status">
        {tabError ? (
          <p className="text-base">✗ {tabError}</p>
        ) : (
          <p className="text-base text-muted">
            Reads as {parsed.notes!.length} {parsed.notes!.length === 1 ? 'note' : 'notes'}. Marks: <b>7b9</b>{' '}
            bends, <b>r7</b> releases, <b>h p / \</b> link two notes, <b>~</b> vibrato, <b>x</b> muted.
          </p>
        )}
      </div>
      {parsed.notes && (
        <LickTab notes={parsed.notes} perBeat={perBeat} capo={0} label={`${title || 'Your lick'} as tab`} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Scale"
          value={scale}
          options={SCALE_OPTIONS}
          onChange={(s) => {
            setScale(s)
            const list = keyOptions(SCALES[s].tonic === 'minor')
            setTonic(list.find((k) => Note.chroma(k) === Note.chroma(tonic)) ?? list[0]!)
          }}
        />
        <Select
          label={`Key (${minor ? 'minor' : 'major'})`}
          value={tonic}
          options={keys.map((k) => [k, music(k)] as const)}
          onChange={setTonic}
        />
        <Select
          label="Style"
          value={style}
          options={Object.entries(STYLE_NAMES) as [LickStyle, string][]}
          onChange={setStyle}
        />
        <TextInput
          label="Fits the chord (a number: 1, 17, 1-7)"
          value={fits}
          onChange={(e) => setFits(e.target.value)}
        />
      </div>
      {fitsError && <p className="text-base">✗ {fitsError}</p>}
      <Segmented
        label="Grid"
        value={perBeat}
        options={[
          [4, '16ths'],
          [3, 'Triplets'],
        ]}
        onChange={setPerBeat}
      />
      <Segmented
        label="Difficulty"
        value={difficulty}
        options={[1, 2, 3] as const}
        onChange={setDifficulty}
      />
      <div role="group" aria-label="Techniques" className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">Techniques, from the tab’s marks</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TECHNIQUE_NAMES) as LickTechnique[]).map((t) => (
            <Chip
              key={t}
              state={techniques.includes(t) ? 'selected' : 'idle'}
              aria-pressed={techniques.includes(t)}
              onClick={() => toggle(t)}
            >
              {TECHNIQUE_NAMES[t]}
            </Chip>
          ))}
        </div>
      </div>
      {!title.trim() && <p className="text-base text-muted">Add a title to save it.</p>}
      {failed && <p className="text-base">✗ Couldn’t save it. {NOT_SAVING}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="lg" disabled={!ready} onClick={() => void save()}>
          Save lick
        </Button>
        <Button size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  )
}
