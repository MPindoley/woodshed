import { useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router'
import { ChordLab } from './modules/chord-lab/ChordLab'
import { Ear } from './modules/ear/Ear'
import { Harmony } from './modules/harmony/Harmony'
import { FindNote } from './modules/notes/FindNote'
import { Rhythm } from './modules/rhythm/Rhythm'
import { ScaleExplorer } from './modules/scales/ScaleExplorer'
import { Studio } from './modules/studio/Studio'
import { Today } from './modules/today/Today'
import { TriadTrainer } from './modules/triads/TriadTrainer'
import { Tuner } from './modules/tuner/Tuner'
import { useMic } from './audio/mic'
import { MicPanel } from './ui/MicPanel'
import { SettingsPanel } from './ui/SettingsPanel'

const MODULES = [
  { path: '/today', name: 'Today', element: <Today /> },
  { path: '/studio', name: 'Fretboard Studio', element: <Studio /> },
  { path: '/chords', name: 'Chord Lab', element: <ChordLab /> },
  { path: '/triads', name: 'Triad Trainer', element: <TriadTrainer /> },
  { path: '/scales', name: 'Scales and Modes', element: <ScaleExplorer /> },
  { path: '/harmony', name: 'Harmony Lab', element: <Harmony /> },
  { path: '/ear', name: 'Ear', element: <Ear /> },
  { path: '/tuner', name: 'Tuner', element: <Tuner /> },
  { path: '/rhythm', name: 'Rhythm', element: <Rhythm /> },
  { path: '/notes', name: 'Find the note', element: <FindNote /> },
]

export default function App() {
  const [panel, setPanel] = useState<'none' | 'neck' | 'mic'>('none')
  const micOn = useMic((m) => m.status === 'on')
  const toggle = (p: 'neck' | 'mic') => setPanel(panel === p ? 'none' : p)
  const headerButton = 'rounded-md border border-line px-3 py-1.5 text-base text-ink hover:border-muted'
  return (
    <BrowserRouter>
      <div className="flex h-dvh flex-col">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-6 py-3">
          <span className="text-xl font-semibold text-accent">Woodshed</span>
          <nav className="flex flex-wrap gap-1" aria-label="Modules">
            {MODULES.map((m) => (
              <NavLink
                key={m.path}
                to={m.path}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-base ${isActive ? 'bg-line text-ink' : 'text-muted hover:text-ink'}`
                }
              >
                {m.name}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              aria-expanded={panel === 'mic'}
              onClick={() => toggle('mic')}
              className={headerButton}
            >
              <span aria-hidden className={micOn ? 'text-accent' : 'text-muted'}>
                ●{' '}
              </span>
              {micOn ? 'Mic on' : 'Mic off'}
            </button>
            <button
              type="button"
              aria-expanded={panel === 'neck'}
              onClick={() => toggle('neck')}
              className={headerButton}
            >
              Neck settings
            </button>
          </div>
        </header>
        {panel === 'neck' && <SettingsPanel />}
        {panel === 'mic' && <MicPanel />}
        <main className="min-h-0 flex-1">
          <Routes>
            {MODULES.map((m) => (
              <Route key={m.path} path={m.path} element={m.element} />
            ))}
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
