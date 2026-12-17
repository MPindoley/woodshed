import { startMic, useMic } from '../audio/mic'
import { Button } from './Button'
import { useSettings } from './settings'

/** What the mic would add here, with a button to turn it on. Renders nothing while the mic is on. */
export function MicOff({ children }: { children: string }) {
  const status = useMic((m) => m.status)
  const inputId = useSettings((s) => s.inputId)
  if (status === 'on') return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3">
      <p className="text-base text-muted">
        {status === 'blocked' ? 'The browser blocked the mic.' : children}
      </p>
      <Button size="sm" disabled={status === 'starting'} onClick={() => void startMic(inputId || undefined)}>
        {status === 'starting' ? 'Starting…' : 'Turn the mic on'}
      </Button>
    </div>
  )
}
