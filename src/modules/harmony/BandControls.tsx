import { useState } from 'react'
import type { Mix } from '../../audio/player'
import { STYLES, type StyleId } from '../../audio/styles'
import { PROGRESSIONS, chartFor, moveChart } from '../../theory/progressions'
import { Button } from '../../ui/Button'
import { Select, Toggle } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { Sheet } from '../../ui/Sheet'
import { BpmControl } from '../rhythm/parts'
import { KEY_OPTIONS, asKey, useHarmony } from './store'

const STYLE_OPTIONS = (Object.keys(STYLES) as StyleId[]).map((id) => [id, STYLES[id].name] as const)
const MIXES: [Mix, string][] = [
  ['drums', 'Drums'],
  ['bass', 'Bass'],
  ['keys', 'Keys'],
]

/** Which of the band's parts sound. */
export function BandParts({
  mute,
  onChange,
}: {
  mute: Record<Mix, boolean>
  onChange: (mute: Record<Mix, boolean>) => void
}) {
  return (
    <div role="group" aria-label="Band" className="flex flex-wrap gap-x-5">
      {MIXES.map(([m, name]) => (
        <Toggle key={m} label={name} checked={!mute[m]} onChange={(on) => onChange({ ...mute, [m]: !on })} />
      ))}
    </div>
  )
}

/** Key, style, progression library, tempo and band parts: the Harmony Lab settings, shared with the Soloing Gym. */
export function BandControls() {
  const h = useHarmony()
  const key = asKey(h.key)
  const library = PROGRESSIONS.flatMap((p, i) => {
    const text = chartFor(p, key, h.numbering)
    return text ? [{ id: String(i), name: p.name, style: p.style, text }] : []
  })
  return (
    <>
      <Select
        label="Key"
        value={h.key}
        options={KEY_OPTIONS}
        onChange={(k) => h.set({ key: k, text: moveChart(h.text, key, asKey(k), h.numbering) })}
      />
      <Select
        label="Style"
        value={h.style}
        options={STYLE_OPTIONS}
        onChange={(style) => h.set({ style, bpm: STYLES[style].bpm })}
      />
      <Select
        label="Progression library"
        value=""
        options={[['', 'Pick one…'], ...library.map((p) => [p.id, p.name] as const)]}
        onChange={(id) => {
          const p = library.find((x) => x.id === id)
          if (p) h.set({ text: p.text, style: p.style, bpm: STYLES[p.style].bpm })
        }}
      />
      <BpmControl bpm={h.bpm} onChange={(bpm) => h.set({ bpm })} />
      <BandParts mute={h.mute} onChange={(mute) => h.set({ mute })} />
    </>
  )
}

/** The band in one line (key, style, tempo, muted parts); opens the band settings in a sheet. */
export function BandButton() {
  const h = useHarmony()
  const [open, setOpen] = useState(false)
  const key = asKey(h.key)
  const muted = MIXES.filter(([m]) => h.mute[m]).map(([, name]) => name.toLowerCase())
  const summary =
    `${music(key.tonic)} ${key.mode} · ${STYLES[h.style].name} · ${h.bpm} bpm` +
    (muted.length ? ` · no ${muted.join(' or ')}` : '')
  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Band settings: ${summary}`}
        icon={<Icon name="sliders" />}
        onClick={() => setOpen(true)}
        className="max-w-full text-left"
      >
        {summary}
      </Button>
      {open && (
        <Sheet label="Band" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-5 p-4">
            <BandControls />
          </div>
        </Sheet>
      )}
    </>
  )
}
