import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import {
  NavLink,
  Navigate,
  Route,
  RouterProvider,
  Routes,
  createBrowserRouter,
  useLocation,
  useRouteError,
} from 'react-router'
import { ChordLab } from './modules/chord-lab/ChordLab'
import { Course } from './modules/course/Course'
import { Ear } from './modules/ear/Ear'
import { Harmony } from './modules/harmony/Harmony'
import { Ideas } from './modules/ideas/Ideas'
import { Journal } from './modules/journal/Journal'
import { FindNote } from './modules/notes/FindNote'
import { Progress } from './modules/progress/Progress'
import { Rhythm } from './modules/rhythm/Rhythm'
import { ScaleExplorer } from './modules/scales/ScaleExplorer'
import { Studio } from './modules/studio/Studio'
import { Technique } from './modules/technique/Technique'
import { Songs } from './modules/songs/Songs'
import { Solo } from './modules/solo/Solo'
import { Today } from './modules/today/Today'
import { Transcribe } from './modules/transcribe/Transcribe'
import { useRunning } from './modules/today/running'
import { TriadTrainer } from './modules/triads/TriadTrainer'
import { Tuner } from './modules/tuner/Tuner'
import { Vocab } from './modules/vocab/Vocab'
import { useMic } from './audio/mic'
import { Actions, Button, IconButton } from './ui/Button'
import { MicPanel } from './ui/MicPanel'
import { SettingsPanel } from './ui/SettingsPanel'
import { Sheet } from './ui/Sheet'
import { useTheme } from './ui/useTheme'
import { useWakeLock } from './ui/useWakeLock'

const MODULES = [
  { path: '/today', name: 'Today', group: 'Practice', element: <Today /> },
  { path: '/course', name: 'Course', group: 'Practice', element: <Course /> },
  { path: '/solo', name: 'Soloing Gym', tab: 'Solo', group: 'Practice', element: <Solo /> },
  { path: '/harmony', name: 'Harmony Lab', tab: 'Harmony', group: 'Practice', element: <Harmony /> },
  { path: '/ear', name: 'Ear', group: 'Practice', element: <Ear /> },
  { path: '/songs', name: 'Songs', group: 'Practice', element: <Songs /> },
  { path: '/ideas', name: 'Ideas', group: 'Practice', element: <Ideas /> },
  { path: '/transcribe', name: 'Transcribe', group: 'Practice', element: <Transcribe /> },
  { path: '/vocab', name: 'Vocabulary', group: 'Practice', element: <Vocab /> },
  { path: '/technique', name: 'Technique Lab', group: 'Practice', element: <Technique /> },
  { path: '/journal', name: 'Journal', group: 'Practice', element: <Journal /> },
  { path: '/progress', name: 'Progress', group: 'Practice', element: <Progress /> },
  { path: '/studio', name: 'Fretboard Studio', group: 'Fretboard', element: <Studio /> },
  { path: '/chords', name: 'Chord Lab', group: 'Fretboard', element: <ChordLab /> },
  { path: '/triads', name: 'Triad Trainer', group: 'Fretboard', element: <TriadTrainer /> },
  { path: '/scales', name: 'Scales and Modes', group: 'Fretboard', element: <ScaleExplorer /> },
  { path: '/notes', name: 'Find the note', group: 'Fretboard', element: <FindNote /> },
  { path: '/tuner', name: 'Tuner', group: 'Tools', element: <Tuner /> },
  { path: '/rhythm', name: 'Rhythm', group: 'Tools', element: <Rhythm /> },
]
const GROUPS = ['Practice', 'Fretboard', 'Tools'] as const
// The phone tab bar; every other page is one tap away under More.
const TABS = ['/today', '/solo', '/harmony', '/ear']

type PanelId = 'none' | 'neck' | 'mic' | 'pages'

// A data router, so a running session can block navigation (useBlocker); the shell keeps its own <Routes>.
const router = createBrowserRouter([{ path: '*', element: <Shell />, errorElement: <Crashed /> }])

export default function App() {
  return <RouterProvider router={router} />
}

/** In place of the app when a page crashes. Both ways out load the app afresh. */
function Crashed() {
  const error = useRouteError()
  return (
    <>
      <header className="band flex h-14 items-center px-4 text-xl font-extrabold tracking-tight">
        Woodshed
      </header>
      <main role="alert" className="flex max-w-3xl flex-col gap-5 px-8 py-6 phone:px-4">
        <h1 className="text-display font-extrabold text-balance">This page stopped working</h1>
        <p className="text-lg">Your saved practice is still on this device.</p>
        <Actions>
          <Button size="lg" onClick={() => location.reload()}>
            Reload
          </Button>
          <Button variant="primary" size="lg" onClick={() => location.assign('/today')}>
            Back to Today
          </Button>
        </Actions>
        <p className="border-t border-line pt-3 text-base break-words text-muted">
          What went wrong: {String(error)}
        </p>
      </main>
    </>
  )
}

/** Past the page links and the page's tabs, onto its task: the first section (else the page's heading). */
function skipToTask(e: MouseEvent) {
  e.preventDefault()
  const task =
    document.querySelector<HTMLElement>('main section') ?? document.querySelector<HTMLElement>('main h1')
  if (!task) return
  task.tabIndex = -1
  task.focus()
  task.addEventListener('blur', () => task.removeAttribute('tabindex'), { once: true })
}

function Shell() {
  useWakeLock()
  useTheme()
  const [panel, setPanel] = useState<PanelId>('none')
  // A running session is the whole app: no page links (leaving it asks first).
  const running = useRunning((s) => s.running)
  const { pathname } = useLocation()
  const here = MODULES.find((m) => m.path === pathname)
  useEffect(() => {
    document.title = here ? `${here.name} · Woodshed` : 'Woodshed'
  }, [here])
  const toggle = (p: PanelId) => setPanel(panel === p ? 'none' : p)
  const close = () => setPanel('none')
  return (
    <div className="flex h-dvh flex-col phone:block phone:h-auto phone:min-h-dvh phone:pb-[var(--nav-h)]">
      <a
        href="#task"
        onClick={skipToTask}
        className="fixed top-1.5 left-4 z-30 inline-flex min-h-11 -translate-y-20 items-center bg-bg px-4 font-bold text-ink underline focus:translate-y-0"
      >
        Skip to the drill
      </a>
      <header className="band flex h-14 shrink-0 items-center gap-3 px-4 phone:sticky phone:top-0 phone:z-20 phone:gap-2 phone:pr-2">
        <span className={`hidden ${running ? '' : 'short:contents'}`}>
          <IconButton
            label="All pages"
            aria-expanded={panel === 'pages'}
            onClick={() => toggle('pages')}
            className="border-band-line"
          >
            <MenuGlyph />
          </IconButton>
        </span>
        <span className="text-xl font-extrabold tracking-tight phone:hidden">Woodshed</span>
        <span className="hidden min-w-0 truncate text-lg font-extrabold phone:block">
          {here?.name ?? 'Woodshed'}
        </span>
        <div className="ml-auto flex shrink-0 gap-2">
          <MicButton open={panel === 'mic'} onClick={() => toggle('mic')} />
          <IconButton
            label="Neck settings"
            aria-expanded={panel === 'neck'}
            onClick={() => toggle('neck')}
            className="border-band-line"
          >
            <NeckGlyph />
          </IconButton>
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
          <PageList onPick={close} />
        </Sheet>
      )}
      <div className="flex min-h-0 flex-1 phone:block">
        <nav
          aria-label="Pages"
          className={`w-56 shrink-0 overflow-y-auto border-r border-line px-3 py-5 phone:hidden ${running ? 'hidden' : ''}`}
        >
          <PageList />
        </nav>
        <main className="min-w-0 flex-1">
          <Routes>
            {MODULES.map((m) => (
              <Route key={m.path} path={m.path} element={m.element} />
            ))}
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </main>
      </div>
      <nav
        aria-label="Main pages"
        className={`fixed inset-x-0 bottom-0 z-20 hidden border-t border-ink bg-bg pb-[env(safe-area-inset-bottom)] short:hidden ${running ? '' : 'phone:flex'}`}
      >
        {TABS.map((path) => {
          const m = MODULES.find((x) => x.path === path)!
          return (
            <NavLink key={path} to={path} onClick={close} className={tabClass}>
              {m.tab ?? m.name}
            </NavLink>
          )
        })}
        <button
          type="button"
          aria-expanded={panel === 'pages'}
          onClick={() => toggle('pages')}
          className={tabClass({ isActive: panel === 'pages' })}
        >
          More
        </button>
      </nav>
    </div>
  )
}

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `relative flex min-h-15 flex-1 items-center justify-center px-1 text-sm ${isActive ? 'font-extrabold text-ink before:absolute before:inset-x-3 before:top-0 before:h-[3px] before:bg-ink' : 'font-semibold text-muted'}`

/** Every page, grouped; the rail on wide screens and the Pages sheet on a phone. */
function PageList({ onPick }: { onPick?: () => void }) {
  return (
    <div className={`flex flex-col gap-5 ${onPick ? 'p-4' : ''}`}>
      {GROUPS.map((g) => (
        <section key={g} aria-label={g} className="flex flex-col gap-0.5">
          <h2 className="px-3 pb-1 text-sm font-semibold text-muted">{g}</h2>
          {MODULES.filter((m) => m.group === g).map((m) => (
            <NavLink
              key={m.path}
              to={m.path}
              onClick={onPick}
              className={({ isActive }) =>
                `flex min-h-11 items-center rounded-sm border-2 px-3 text-base transition-colors duration-150 ${isActive ? 'border-ink font-extrabold text-ink' : 'border-transparent font-semibold text-ink hover:bg-ink/[0.07]'}`
              }
            >
              {m.name}
            </NavLink>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Mic on/off with a live five-bar level; its own component so the level doesn't re-render the shell. */
function MicButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const on = useMic((m) => m.status === 'on')
  const rms = useMic((m) => m.rms)
  const db = 20 * Math.log10(rms + 1e-9)
  const lit = on ? Math.round(Math.max(0, Math.min(5, (db + 60) / 10))) : 0
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className="flex h-11 items-center gap-2.5 rounded-sm border border-band-line px-3 font-semibold transition-colors duration-150 hover:border-band-ink aria-expanded:border-band-ink"
    >
      <span aria-hidden className="flex h-4 items-end gap-0.5">
        {[4, 7, 10, 13, 16].map((h, i) => (
          <i
            key={h}
            className={`w-[3px] ${i < lit ? 'bg-band-ink' : 'bg-band-line'}`}
            style={{ height: h }}
          />
        ))}
      </span>
      {on ? 'Mic' : 'Mic off'}
    </button>
  )
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
    >
      {children}
    </svg>
  )
}
const MenuGlyph = () => (
  <Glyph>
    <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
  </Glyph>
)
const NeckGlyph = () => (
  <Glyph>
    <path d="M3 8h18M3 12h18M3 16h18M8 6v12M14 6v12M19 6v12" strokeLinecap="round" />
  </Glyph>
)
