import { useEffect, useMemo, useState } from 'react'
import { STYLES, type StyleId } from '../../audio/styles'
import { saveSong, setDraft, useDrafts, type Draft } from '../../data/songs'
import type { Song, SongBar } from '../../theory/song'
import { detectKeys, outsideChords } from '../../theory/song-analysis'
import { ChartError } from '../../theory/song-chart'
import { Button, Cross } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Select, TextInput } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { asKey, KEY_OPTIONS, numberedFrom, useHarmony } from '../harmony/store'
import { BpmControl } from '../rhythm/parts'
import { AskFirst } from './AskFirst'
import { chartText, draftNow, keyId, keyName, readChart, sureWords, typedSong } from './chart'
import { beatOf } from './loop'
import { SongChart } from './SongChart'
import { useArrival } from './useArrival'

const METERS = [
  ['4/4', '4/4'],
  ['3/4', '3/4'],
  ['6/8', '6/8'],
] as const
type Meter = (typeof METERS)[number][0]
const STYLE_OPTIONS = (Object.keys(STYLES) as StyleId[]).map((id) => [id, STYLES[id].name] as const)

/** Each sign of the chart language with an example. */
const SIGNS: [string, string][] = [
  ['1 5 6- 4', 'One bar each: numbers, Roman numerals (I V vi IV) or chord letters (G D Em C).'],
  ['(2- 5)', 'Two chords share a bar.'],
  ['1/3', 'The 1 chord with its 3 in the bass. D/F# works too.'],
  ['[Verse]', 'A section starts here.'],
  ['|: 1 4 :|', 'Play it twice. :| x3 plays it three times.'],
  ['|: 1 4 1: 5 :| 2: 1', 'A repeat with a first and a second ending.'],
  ['%', 'The bar before, again.'],
  ['N.C.', 'No chord: the band rests for a bar.'],
  ['>4', 'A push: the chord comes an 8th early.'],
  ['<4>', 'A diamond: struck once and left to ring.'],
]

const blank: Draft = { title: '', key: 'C', time: [4, 4], bpm: STYLES.pop.bpm, style: 'pop', text: '' }

/**
 * Types a chart, or edits one. What he types is read as he goes: the last chart that read stays in view, and an error
 * names its line. The draft is kept until he saves or discards it.
 */
export function ChartEditor(props: { song?: Song; onBack: () => void; onSaved: (song: Song) => void }) {
  const { song } = props
  const start = useArrival<HTMLElement>()
  const numbering = useHarmony((h) => h.numbering)
  const id = song?.id ?? 'new'
  const kept = useDrafts((s) => s.drafts[id])
  const [before] = useState<Draft>(() =>
    song
      ? {
          title: song.title,
          key: keyId(song.key),
          time: song.bars[0]!.time,
          bpm: Math.round(song.bpm / beatOf(song.bars[0]!.time)),
          style: song.style ?? 'pop',
          text: chartText(song, numbering),
          numbering,
        }
      : { ...blank, numbering },
  )
  const draft = useMemo(() => (kept ? draftNow(kept, numbering) : before), [kept, numbering, before])
  const set = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch }
    // Typed back to what is saved, it has nothing unsaved.
    setDraft(id, JSON.stringify(next) === JSON.stringify(before) ? undefined : next)
  }
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { text, time } = draft
  const count = draft.numbering ?? numbering
  const key = useMemo(() => asKey(draft.key), [draft.key])

  const read = useMemo(() => {
    const parse = (k = key) => readChart(text, k, count, time)
    try {
      const bars = parse()
      // Letters name the same chords in any key, so the bars they read as change with it; numbers never do.
      const other = parse({ tonic: key.tonic === 'C' ? 'D' : 'C', mode: key.mode })
      return { bars, letters: JSON.stringify(bars) !== JSON.stringify(other) }
    } catch (e) {
      const { message, line } = e as ChartError
      return { problem: line ? `Line ${line}: ${message}` : message }
    }
  }, [text, key, count, time])
  const [last, setLast] = useState<readonly SongBar[]>([])
  if (read.bars && read.bars !== last) setLast(read.bars)
  const bars = read.bars ?? last
  const shown = useMemo(
    () => (bars.length ? typedSong({ ...draft, key, bars }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn from its bars and key alone
    [bars, key],
  )
  const outside = useMemo(
    () => (shown ? outsideChords(shown, numberedFrom(key, numbering).tonic) : []),
    [shown, key, numbering],
  )
  const guess = useMemo(() => (shown && read.letters ? detectKeys(shown)[0] : undefined), [shown, read])
  const better = guess && KEY_OPTIONS.find(([k]) => k === keyId(guess.key))
  const untouched = JSON.stringify(draft) === JSON.stringify(before)
  const problem = (text.trim() && read.problem) || ''
  /** What is wrong is said once he stops typing: half a bar is no mistake, and the line would push the chart about. */
  const [said, setSaid] = useState(problem)
  useEffect(() => {
    const pause = setTimeout(() => setSaid(problem), problem ? 600 : 0)
    return () => clearTimeout(pause)
  }, [problem, text])

  const save = async () => {
    if (!read.bars) return
    setSaving(true) // until the page goes: each save of a new chart is another song
    const next = typedSong({ ...draft, key, bars: read.bars, title: draft.title.trim() })
    try {
      const saved = song ? { ...next, id: song.id, time: song.time } : next
      await saveSong(saved)
      setDraft(id)
      props.onSaved(saved)
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  return (
    <Page title={song ? `Edit ${song.title}` : 'Type a chart'}>
      <div className="flex items-center gap-3">
        <Button variant="ghost" className="-ml-4" icon={<Icon name="arrow-left" />} onClick={props.onBack}>
          {song ? 'Back' : 'Songs'}
        </Button>
        {!untouched && <p className="text-base text-muted">Kept here until you save it.</p>}
      </div>
      <section ref={start} tabIndex={-1} aria-label="The chart" className="flex flex-col gap-4 outline-none!">
        <TextInput label="Title" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <Select
            label="Key"
            value={draft.key}
            options={KEY_OPTIONS.map(([k, name]) => [k, music(name)] as const)}
            onChange={(k) => set({ key: k })}
          />
          <Segmented<Meter>
            label="Meter"
            value={time.join('/') as Meter}
            options={METERS}
            onChange={(m) => set({ time: m.split('/').map(Number) as [number, number] })}
          />
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
          Chart
          <textarea
            value={text}
            onChange={(e) => set({ text: e.target.value })}
            onBlur={() => setSaid(problem)}
            rows={6}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            placeholder={'[Verse]\n1 5 6- 4'}
            className="rounded-sm border border-rule bg-bg p-3 font-mono text-lg leading-relaxed text-ink placeholder:text-muted hover:border-ink"
          />
        </label>
        <p role="alert" className="flex items-start gap-2 text-base font-semibold empty:hidden">
          {problem && said && (
            <>
              <Cross className="mt-1 size-4 shrink-0" />
              <span>{said}</span>
            </>
          )}
        </p>
        {better && better[0] !== draft.key && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-base">
              These chords sound like {keyName(asKey(better[0]))} ({sureWords(guess.sure)}).
            </p>
            <Button size="sm" onClick={() => set({ key: better[0] })}>
              Use {keyName(asKey(better[0]))}
            </Button>
          </div>
        )}
        {shown && <SongChart song={shown} spot={null} outside={outside} />}
        <Disclosure label="How to type it" summary="numbers or letters, sections, repeats">
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-base">
            {SIGNS.map(([sign, words]) => (
              <div key={sign} className="contents">
                <dt className="font-mono font-bold">{sign}</dt>
                <dd>{words}</dd>
              </div>
            ))}
          </dl>
        </Disclosure>
      </section>
      <div className="max-w-sm">
        <Select
          label="Band"
          value={draft.style}
          options={STYLE_OPTIONS}
          onChange={(style) => set({ style, bpm: STYLES[style].bpm })}
        />
      </div>
      <BpmControl bpm={draft.bpm} onChange={(bpm) => set({ bpm })} />
      <p role="alert" className="text-base empty:hidden">
        {error && `✗ ${error}`}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          size="lg"
          disabled={saving || !read.bars || !draft.title.trim()}
          onClick={() => void save()}
        >
          Save the chart
        </Button>
        {!untouched && (
          <AskFirst
            action="Discard"
            question={song ? 'Discard your changes?' : 'Discard this chart?'}
            keep="Keep typing"
            onYes={() => {
              setDraft(id)
              props.onBack()
            }}
          />
        )}
        {read.bars && !draft.title.trim() && (
          <p className="text-base text-muted">Give it a title to save it.</p>
        )}
      </div>
    </Page>
  )
}
