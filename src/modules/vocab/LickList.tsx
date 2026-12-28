import { useMemo, useState } from 'react'
import type { Attempt } from '../../data/db'
import { LICK_STEPS, passedSteps } from '../../practice/vocab'
import { parseTab, type Lick, type LickStyle, type LickTechnique } from '../../theory/licks'
import { Check, Chip } from '../../ui/Button'
import { DegreeChip } from '../../ui/DegreeChip'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented } from '../../ui/Field'
import { STEP_NAMES, STYLE_NAMES, TECHNIQUE_NAMES } from './plan'

type StyleFilter = 'all' | LickStyle | 'own'
const LEVELS = [2, 3, 4, 5, 6, 7] as const

/** The degrees a lick plays, in order (a double stop's notes low to high); none if its tab no longer reads. */
function degrees(lick: Lick) {
  try {
    return parseTab(lick.tab, lick.tonic, lick.scale).map((n) => n.degree)
  } catch {
    return []
  }
}

/** The five steps as small boxes, hatched with a check once passed. */
function StepMarks({ passed }: { passed: Set<string> }) {
  const done = LICK_STEPS.filter((s) => passed.has(s))
  return (
    <span
      role="img"
      aria-label={
        done.length
          ? `Passed: ${done.map((s) => STEP_NAMES[LICK_STEPS.indexOf(s)]).join(', ')}`
          : 'No steps passed yet'
      }
      className="flex shrink-0 gap-1"
    >
      {LICK_STEPS.map((s, i) => (
        <span
          key={s}
          className={`inline-grid size-6 place-items-center border text-xs font-extrabold ${passed.has(s) ? 'hatch border-rule' : 'border-line text-muted'}`}
        >
          {passed.has(s) ? <Check className="size-3 text-ink" /> : i + 1}
        </span>
      ))}
    </span>
  )
}

/** Every lick, filtered by style (or Matt's own), technique, difficulty and level; a row picks the lick shown above. */
export function LickList({
  licks,
  attempts,
  current,
  onPick,
}: {
  licks: readonly Lick[]
  attempts: readonly Attempt[]
  current: string
  onPick: (id: string) => void
}) {
  const [style, setStyle] = useState<StyleFilter>('all')
  const [technique, setTechnique] = useState<'any' | LickTechnique>('any')
  const [difficulty, setDifficulty] = useState<'any' | 1 | 2 | 3>('any')
  const [level, setLevel] = useState<'any' | (typeof LEVELS)[number]>('any')
  const rows = useMemo(() => licks.map((l) => ({ lick: l, degrees: degrees(l) })), [licks])
  const shown = rows.filter(
    ({ lick: l }) =>
      (style === 'all' || (style === 'own' ? l.own : l.style === style && !l.own)) &&
      (technique === 'any' || l.techniques.includes(technique)) &&
      (difficulty === 'any' || l.difficulty === difficulty) &&
      (level === 'any' || l.level === level),
  )
  const more = [
    technique !== 'any' && TECHNIQUE_NAMES[technique].toLowerCase(),
    difficulty !== 'any' && `difficulty ${difficulty}`,
    level !== 'any' && `level ${level}`,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Style"
        value={style}
        options={[
          ['all', 'All'],
          ...(Object.entries(STYLE_NAMES) as [LickStyle, string][]),
          ['own', 'Yours'],
        ]}
        onChange={setStyle}
      />
      <Disclosure
        label="More filters"
        summary={more.length ? more.join(' · ') : 'any technique, difficulty and level'}
      >
        <Segmented
          label="Technique"
          value={technique}
          options={[['any', 'Any'], ...(Object.entries(TECHNIQUE_NAMES) as [LickTechnique, string][])]}
          onChange={setTechnique}
        />
        <Segmented
          label="Difficulty"
          value={difficulty}
          options={[['any', 'Any'], ...([1, 2, 3] as const).map((d) => [d, String(d)] as const)]}
          onChange={setDifficulty}
        />
        <Segmented
          label="Level"
          value={level}
          options={[['any', 'Any'], ...LEVELS.map((n) => [n, String(n)] as const)]}
          onChange={setLevel}
        />
      </Disclosure>
      {shown.length ? (
        <ul className="flex flex-col gap-2" aria-label="Licks">
          {shown.map(({ lick: l, degrees: ds }) => (
            <li key={l.id}>
              <Chip
                state={l.id === current ? 'current' : 'idle'}
                aria-current={l.id === current ? 'true' : undefined}
                onClick={() => onPick(l.id)}
                className="w-full items-stretch gap-2 px-3 py-2.5 text-left"
              >
                <span className="flex items-start justify-between gap-3 max-md:flex-col max-md:gap-2">
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold wrap-anywhere">{l.title}</span>
                    <span className="block text-base font-normal text-muted">
                      {l.own ? 'Yours · ' : ''}
                      {STYLE_NAMES[l.style]} ·{' '}
                      <span className="whitespace-nowrap">difficulty {l.difficulty}</span> ·{' '}
                      <span className="whitespace-nowrap">level {l.level}</span>
                    </span>
                  </span>
                  <StepMarks passed={passedSteps(l.id, attempts)} />
                </span>
                <span className="flex flex-wrap gap-x-2.5 gap-y-1 text-base" aria-label="Degrees">
                  {ds.map((d, i) => (
                    <DegreeChip key={i} degree={d} />
                  ))}
                </span>
              </Chip>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-lg text-muted">
          {style === 'own' && !licks.some((l) => l.own)
            ? 'No licks of your own yet: add one.'
            : 'No licks match these filters.'}
        </p>
      )}
    </div>
  )
}
