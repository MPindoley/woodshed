import { useState } from 'react'
import {
  NavLink,
  Navigate,
  Route,
  RouterProvider,
  Routes,
  createBrowserRouter,
  useLocation,
} from 'react-router'
import { ChordLab } from './modules/chord-lab/ChordLab'
import { Ear } from './modules/ear/Ear'
import { Harmony } from './modules/harmony/Harmony'
import { FindNote } from './modules/notes/FindNote'
import { Rhythm } from './modules/rhythm/Rhythm'
import { ScaleExplorer } from './modules/scales/ScaleExplorer'
import { Studio } from './modules/studio/Studio'
import { Solo } from './modules/solo/Solo'
import { Today } from './modules/today/Today'
import { useRunning } from './modules/today/running'
import { TriadTrainer } from './modules/triads/TriadTrainer'
import { Tuner } from './modules/tuner/Tuner'
import { useMic } from './audio/mic'
import { MicPanel } from './ui/MicPanel'
import { SettingsPanel } from './ui/SettingsPanel'
import { Sheet } from './ui/Sheet'
import { useWakeLock } from './ui/useWakeLock'

const MODULES = [
  { path: '/today', name: 'Today', element: <Today /> },
  { path: '/solo', name: 'Soloing Gym', tab: 'Solo', element: <Solo /> },
  { path: '/studio', name: 'Fretboard Studio', element: <Studio /> },
  { path: '/chords', name: 'Chord Lab', element: <ChordLab /> },
  { path: '/triads', name: 'Triad Trainer', element: <TriadTrainer /> },
  { path: '/scales', name: 'Scales and Modes', element: <ScaleExplorer /> },
  { path: '/harmony', name: 'Harmony Lab', tab: 'Harmony', element: <Harmony /> },
  { path: '/ear', name: 'Ear', element: <Ear /> },
  { path: '/tuner', name: 'Tuner', element: <Tuner /> },
  { path: '/rhythm', name: 'Rhythm', element: <Rhythm /> },
  { path: '/notes', name: 'Find the note', element: <FindNote /> },
]
// The phone tab bar; every other page is one tap away under More.
const TABS = ['/today', '/solo', '/harmony', '/ear']

type PanelId = 'none' | 'neck' | 'mic' | 'pages'

// A data router, so a running session can block navigation (useBlocker); the shell keeps its own <Routes>.
const router = createBrowserRouter([{ path: '*', element: <Shell /> }])

export default function App() {
  return <RouterProvider router={router} />
}

function Shell() {
  useWakeLock()
  const [panel, setPanel] = useState<PanelId>('none')
  const micOn = useMic((m) => m.status === 'on')
  // A running session is the whole app: no page links (leaving it asks first).
  const running = useRunning((s) => s.running)
  const { pathname } = useLocation()
  const here = MODULES.find((m) => m.path === pathname)
  const toggle = (p: PanelId) => setPanel(panel === p ? 'none' : p)
  const close = () => setPanel('none')
  const headerButton = 'rounded-md border border-line px-3 py-1.5 text-base text-ink hover:border-muted'
  const tab = 'flex min-h-14 flex-1 items-center justify-center px-1 text-sm'
  return (
    <div
      className={`flex h-dvh flex-col phone:block phone:h-auto phone:min-h-dvh phone:pb-[var(--nav-h)] ${running ? '[--nav-h:0px]' : ''}`}
    >
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-6 py-3 phone:sticky phone:top-0 phone:z-20 phone:h-12 phone:flex-nowrap phone:gap-2 phone:bg-bg phone:px-3 phone:py-0">
        <button
          type="button"
          aria-expanded={panel === 'pages'}
          onClick={() => toggle('pages')}
          className={`hidden ${running ? '' : 'short:block'} ${headerButton}`}
        >
          Menu
        </button>
        <span className="text-xl font-semibold text-accent phone:hidden">Woodshed</span>
        <span className="hidden truncate text-lg font-semibold phone:block">{here?.name ?? 'Woodshed'}</span>
        <nav className={`${running ? 'hidden' : 'flex'} flex-wrap gap-1 phone:hidden`} aria-label="Modules">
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
        <div className="ml-auto flex shrink-0 gap-2">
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
            aria-label="Neck settings"
            aria-expanded={panel === 'neck'}
            onClick={() => toggle('neck')}
            className={headerButton}
          >
            Neck<span className="phone:hidden"> settings</span>
          </button>
        </div>
      </header>
      {panel === 'neck' && (
        <Sheet label="Neck settings" onClose={close}>
          <SettingsPanel />
        </Sheet>
      )}
      {panel === 'mic' && (
        <Sheet label="Mic" onClose={close}>
          <MicPanel />
        </Sheet>
      )}
      {panel === 'pages' && !running && (
        <Sheet label="Pages" onClose={close}>
          <nav aria-label="All pages" className="grid grid-cols-2 gap-2 p-4">
            {MODULES.map((m) => (
              <NavLink
                key={m.path}
                to={m.path}
                onClick={close}
                className={({ isActive }) =>
                  `flex min-h-14 items-center rounded-md border px-4 text-base ${isActive ? 'border-accent text-accent' : 'border-line text-ink'}`
                }
              >
                {m.name}
              </NavLink>
            ))}
          </nav>
        </Sheet>
      )}
      <main className="min-h-0 flex-1">
        <Routes>
          {MODULES.map((m) => (
            <Route key={m.path} path={m.path} element={m.element} />
          ))}
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <nav
        aria-label="Main pages"
        className={`fixed inset-x-0 bottom-0 z-20 hidden border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] short:hidden ${running ? '' : 'phone:flex'}`}
      >
        {TABS.map((path) => {
          const m = MODULES.find((x) => x.path === path)!
          return (
            <NavLink
              key={path}
              to={path}
              onClick={close}
              className={({ isActive }) => `${tab} ${isActive ? 'font-semibold text-accent' : 'text-muted'}`}
            >
              {m.tab ?? m.name}
            </NavLink>
          )
        })}
        <button
          type="button"
          aria-expanded={panel === 'pages'}
          onClick={() => toggle('pages')}
          className={`${tab} ${panel === 'pages' ? 'font-semibold text-accent' : 'text-muted'}`}
        >
          More
        </button>
      </nav>
    </div>
  )
}
