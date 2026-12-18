const ARROW = { ArrowRight: 'M4 12h15M13 6l6 6-6 6', ArrowLeft: 'M20 12H5M11 6l-6 6 6 6' }
const NAMES: Record<string, string> = { ArrowRight: 'Right arrow', ArrowLeft: 'Left arrow', ' ': 'Space' }
/** What the cap prints, short enough to sit in a button. */
const CAPS: Record<string, string> = { ' ': 'Space', Backspace: 'Bksp', Escape: 'Esc' }

/**
 * A keycap for the key (or pedal) that does this. Hidden on touch screens unless `always` (the pedal bar shows
 * its arrows everywhere, since the pedal sends them).
 */
export function Kbd({ k, always }: { k: string; always?: boolean }) {
  const path = ARROW[k as keyof typeof ARROW]
  return (
    <kbd
      title={NAMES[k] ?? k}
      className={`inline-grid h-7 min-w-7 shrink-0 place-items-center rounded-sm border border-b-[2.5px] border-current px-1.5 font-sans text-sm leading-none font-bold ${always ? '' : 'pointer-coarse:hidden'}`}
    >
      {path ? (
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.25}>
          <path d={path} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        (CAPS[k] ?? k)
      )}
    </kbd>
  )
}
