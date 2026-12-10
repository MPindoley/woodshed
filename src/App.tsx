import { useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router'
import { ChordLab } from './modules/chord-lab/ChordLab'
import { ScaleExplorer } from './modules/scales/ScaleExplorer'
import { Studio } from './modules/studio/Studio'
import { TriadTrainer } from './modules/triads/TriadTrainer'
import { SettingsPanel } from './ui/SettingsPanel'

const MODULES = [
  { path: '/studio', name: 'Fretboard Studio', element: <Studio /> },
  { path: '/chords', name: 'Chord Lab', element: <ChordLab /> },
  { path: '/triads', name: 'Triad Trainer', element: <TriadTrainer /> },
  { path: '/scales', name: 'Scales and Modes', element: <ScaleExplorer /> },
]

export default function App() {
  const [settings, setSettings] = useState(false)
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
          <button
            type="button"
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
            className="ml-auto rounded-md border border-line px-3 py-1.5 text-base text-ink hover:border-muted"
          >
            Neck settings
          </button>
        </header>
        {settings && <SettingsPanel />}
        <main className="min-h-0 flex-1">
          <Routes>
            {MODULES.map((m) => (
              <Route key={m.path} path={m.path} element={m.element} />
            ))}
            <Route path="*" element={<Navigate to="/studio" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
