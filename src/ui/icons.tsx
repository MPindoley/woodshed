// The app's own icon set: 24×24, 2 px live-area margin, outline strokes in currentColor with round caps and joins.
// Fills appear only where the meaning needs a solid mark: the transport, star-filled, the live-mic dot, note dots.
const F = 'currentColor'

const PATHS = {
  // Pages and tabs
  today: <path d="M3 15h18M9 19h6M7 15a5 5 0 0 1 10 0M12 5.5V8M5.3 8.3 7 10M18.7 8.3 17 10" />,
  solo: (
    <path d="M12 3c4.5 0 8 1.5 8 4.5 0 4.5-5 10.5-6.7 12.8a1.6 1.6 0 0 1-2.6 0C9 18 4 12 4 7.5 4 4.5 7.5 3 12 3Z" />
  ),
  harmony: <path d="M4 17h9M7.5 12h9M11 7h9" />,
  ear: (
    <path d="M7 18.5a2.8 2.8 0 0 0 5.2 1c.9-1.9 1.6-3 3.2-4.6C17 13.4 18.5 11.6 18.5 9A6.5 6.5 0 0 0 5.5 9M9 9.5a3.5 3.5 0 0 1 7 0c0 1.5-.8 2.3-1.8 3M10.5 13.5a1.5 1.5 0 0 1 0 3" />
  ),
  // Three dots: a menu of actions (the session's Pause, Next block, End), not page navigation.
  more: (
    <>
      <circle cx="5" cy="12" r="1.25" fill={F} />
      <circle cx="12" cy="12" r="1.25" fill={F} />
      <circle cx="19" cy="12" r="1.25" fill={F} />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  studio: (
    <>
      <path d="M2 8h20M2 16h20M8 8v8M16 8v8" />
      <circle cx="4.25" cy="12" r="2" fill={F} stroke="none" />
      <circle cx="12" cy="12" r="2" fill={F} stroke="none" />
      <circle cx="19.75" cy="12" r="2" fill={F} stroke="none" />
    </>
  ),
  chord: (
    <>
      <path d="M5 4h14M5 4v16M9.67 4v16M14.33 4v16M19 4v16M5 12h14" />
      <circle cx="9.67" cy="8" r="2" fill={F} stroke="none" />
      <circle cx="14.33" cy="16" r="2" fill={F} stroke="none" />
    </>
  ),
  triad: (
    <>
      <path d="M12 5.5 19.5 18.5h-15Z" />
      <circle cx="12" cy="5.5" r="2.25" fill={F} stroke="none" />
      <circle cx="19.5" cy="18.5" r="2.25" fill={F} stroke="none" />
      <circle cx="4.5" cy="18.5" r="2.25" fill={F} stroke="none" />
    </>
  ),
  scale: <path d="M3 19h4.5v-4.5H12V10h4.5V5.5H21" />,
  target: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <circle cx="12" cy="12" r=".5" fill={F} />
    </>
  ),
  rhythm: (
    <>
      <ellipse cx="7" cy="18" rx="2.75" ry="2" transform="rotate(-20 7 18)" fill={F} />
      <ellipse cx="17" cy="18" rx="2.75" ry="2" transform="rotate(-20 17 18)" fill={F} />
      <path d="M9.5 17V5M19.5 17V5" />
      <path d="M9.5 4h10v2.5h-10Z" fill={F} />
    </>
  ),
  tuner: (
    <>
      <path d="M3 16a9 9 0 0 1 18 0M12 7v2M5.6 9.6 7 11M18.4 9.6 17 11M12 16l2-5.5" />
      <circle cx="12" cy="16" r="1.5" fill={F} />
    </>
  ),
  metronome: <path d="M9.5 3h5L19 21H5ZM6.25 16h11.5M12 16l6-11" />,
  neck: <path d="M2 8h20M2 16h20M7 8v8M12 8v8M17 8v8" />,

  // Mic and sound
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </>
  ),
  'mic-live': (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
      <circle cx="19.5" cy="4.5" r="1.5" fill={F} />
    </>
  ),
  // The mic is cut where the slash crosses it, so the slash reads on its own.
  'mic-off': (
    <path d="M9.76 4.01A3 3 0 0 1 15 6v3.25M12.24 13.99A3 3 0 0 1 9 11M19 11a7 7 0 0 1-.28 1.96M15.38 17.13A7 7 0 0 1 5 11M12 18v3M9 21h6M5 3l15 15" />
  ),
  headphones: (
    <path d="M4 19v-7a8 8 0 0 1 16 0v7M4 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 2 2 0 0 1-2-2M20 14h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2 2 2 0 0 0 2-2" />
  ),
  volume: <path d="M11 5 7 9H4v6h3l4 4ZM15 9a4 4 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11" />,

  // Transport (solid)
  play: <path d="M8.5 5.5v13L19 12Z" fill={F} />,
  pause: <path d="M7 5h2.5v14H7ZM14.5 5H17v14h-2.5Z" fill={F} />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" fill={F} />,
  record: <circle cx="12" cy="12" r="6.5" fill={F} />,
  skip: <path d="M5.5 5.5v13L14 12ZM17 5.5h1.5v13H17Z" fill={F} />,
  prev: <path d="M18.5 5.5v13L10 12ZM7 5.5H5.5v13H7Z" fill={F} />,

  // Direction
  'chevron-left': <path d="m15 6-6 6 6 6" />,
  'chevron-right': <path d="m9 6 6 6-6 6" />,
  'chevron-up': <path d="m6 15 6-6 6 6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'arrow-left': <path d="M19 12H5M11 6l-6 6 6 6" />,
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  undo: <path d="M9 5 5 9l4 4M5 9h9.5a5 5 0 0 1 0 10H10" />,
  repeat: <path d="M4 11v-1a4 4 0 0 1 4-4h11M16 3l3 3-3 3M20 13v1a4 4 0 0 1-4 4H5M8 15l-3 3 3 3" />,
  external: <path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5M15 3h6v6M21 3l-9 9" />,

  // Marks and status
  close: <path d="m7 7 10 10M17 7 7 17" />,
  check: <path d="m4 12.5 5 5 11-11" />,
  cross: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  star: (
    <path d="M12 3.5 14.7 9.18 20.94 10 16.37 14.32 17.53 20.5 12 17.5 6.47 20.5 7.63 14.32 3.06 10 9.3 9.18Z" />
  ),
  'star-filled': (
    <path
      d="M12 3.5 14.7 9.18 20.94 10 16.37 14.32 17.53 20.5 12 17.5 6.47 20.5 7.63 14.32 3.06 10 9.3 9.18Z"
      fill={F}
    />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5v6" />
      <circle cx="12" cy="7.5" r=".5" fill={F} />
    </>
  ),
  alert: (
    <>
      <path d="M11.02 5.24Q12 3.5 12.98 5.24l7.04 12.52Q21 19.5 19 19.5H5q-2 0-1.02-1.74Z" />
      <path d="M12 9v4" />
      <circle cx="12" cy="16" r=".5" fill={F} />
    </>
  ),

  // Controls
  sliders: (
    <>
      <path d="M4 6h3M11 6h9M4 12h9M17 12h3M4 18h2M10 18h10" />
      <circle cx="9" cy="6" r="2" />
      <circle cx="15" cy="12" r="2" />
      <circle cx="8" cy="18" r="2" />
    </>
  ),
  keyboard: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M7 10h.01M12 10h.01M17 10h.01M7 14h.01M17 14h.01M10 14h4" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M10 3h4M12 3v3M12 13.5l3-3M18 7.5 19.5 6" />
    </>
  ),
  'drag-handle': (
    <>
      <circle cx="9" cy="6" r=".75" fill={F} />
      <circle cx="15" cy="6" r=".75" fill={F} />
      <circle cx="9" cy="12" r=".75" fill={F} />
      <circle cx="15" cy="12" r=".75" fill={F} />
      <circle cx="9" cy="18" r=".75" fill={F} />
      <circle cx="15" cy="18" r=".75" fill={F} />
    </>
  ),
}

export type IconName = keyof typeof PATHS

// eslint-disable-next-line react-refresh/only-export-components -- the name list is for tests and pickers
export const ICON_NAMES = Object.keys(PATHS) as IconName[]

/** Decorative unless `title` is given, which makes it an image with that accessible name. */
export function Icon({
  name,
  size = 20,
  strokeWidth = 1.75,
  title,
  className,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  title?: string
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable={title ? undefined : 'false'}
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  )
}
