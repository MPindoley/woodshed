import { useState } from 'react'
import type { Lean } from '../../practice/routine'
import { Actions, Button } from '../../ui/Button'
import { Select, TextInput } from '../../ui/Field'
import { music } from '../../ui/music'
import { useSettings } from '../../ui/settings'

const LEANS: readonly (readonly ['' | Lean, string])[] = [
  ['', 'Nothing in particular'],
  ['motion', 'Constant motion'],
  ['gap', 'Gap click'],
  ['degrees', 'Drone degrees'],
  ['intervals', 'Intervals'],
  ['sing', 'Sing to fret'],
]

/**
 * The focus line for the week starting `monday`: the review suggests one, Matt keeps it or rewrites it, and the
 * routine leans toward its drill that week (settings `focus`). Shared by Today and the journal.
 */
export function FocusLine({
  monday,
  suggested,
}: {
  monday: string
  suggested?: { text: string; lean?: Lean } | null
}) {
  const focus = useSettings((s) => s.focus)
  const set = useSettings((s) => s.set)
  const current = focus?.week === monday ? focus : null
  const [draft, setDraft] = useState<{ text: string; lean: '' | Lean } | null>(null)

  const save = (f: { text: string; lean?: '' | Lean }) =>
    set({ focus: { week: monday, text: f.text.trim(), ...(f.lean && { lean: f.lean }) } })

  if (draft)
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.text.trim()) save(draft)
          else set({ focus: null })
          setDraft(null)
        }}
      >
        <TextInput
          label="This week's focus"
          value={draft.text}
          maxLength={120}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        />
        <Select
          label="The routine leans toward"
          value={draft.lean}
          options={LEANS}
          onChange={(lean) => setDraft({ ...draft, lean })}
        />
        <Actions>
          <Button type="submit">Save</Button>
          <Button variant="ghost" onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </Actions>
      </form>
    )

  const edit = () =>
    setDraft({ text: current?.text ?? suggested?.text ?? '', lean: current?.lean ?? suggested?.lean ?? '' })
  return (
    <div className="flex flex-col gap-2">
      {current ? (
        <p className="text-lg">
          <span className="text-muted">Focus this week: </span>
          <span className="font-extrabold">{music(current.text)}</span>
        </p>
      ) : suggested ? (
        <p className="text-lg">
          <span className="text-muted">Suggested focus: </span>
          <span className="font-extrabold">{music(suggested.text)}</span>
        </p>
      ) : (
        <p className="text-lg text-muted">No focus set for this week.</p>
      )}
      <Actions>
        {!current && suggested && <Button onClick={() => save(suggested)}>Use it</Button>}
        <Button variant="ghost" onClick={edit}>
          {current || suggested ? 'Rewrite' : 'Set a focus'}
        </Button>
      </Actions>
    </div>
  )
}
