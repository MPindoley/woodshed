import { startMic, useMic } from '../audio/mic'
import { Button, Cross } from './Button'
import { useSettings } from './settings'

/**
 * What the mic would add here, or why it is off (blocked, not found, stopped by itself), with a button to turn it on.
 * Renders nothing while the mic is on.
 */
export function MicOff({ children }: { children: string }) {
  const status = useMic((m) => m.status)
  const message = useMic((m) => m.message)
  const inputId = useSettings((s) => s.inputId)
  if (status === 'on') return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3">
      <p role="status" className={`text-base ${message ? 'flex items-start gap-2' : 'text-muted'}`}>
        {message && (
          <span aria-hidden className="flex h-[1lh] shrink-0 items-center">
            <Cross />
          </span>
        )}
        {message || children}
      </p>
      <Button size="sm" disabled={status === 'starting'} onClick={() => void startMic(inputId || undefined)}>
        {status === 'starting' ? 'Starting…' : 'Turn the mic on'}
      </Button>
    </div>
  )
}
