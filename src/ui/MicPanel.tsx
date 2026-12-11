import { Link } from 'react-router'
import { startMic, stopMic, useMic } from '../audio/mic'
import { Select } from './Field'
import { useSettings } from './settings'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
const toPercent = (x: number) => Math.max(0, Math.min(100, ((20 * Math.log10(x + 1e-9) + 60) / 60) * 100))

/** Mic or interface input: on/off, device, level meter, clipping warning, latency. */
export function MicPanel() {
  const { status, message, label, devices, rms, peak, clipping } = useMic()
  const { inputId, latencyMs, set } = useSettings()
  const on = status === 'on'
  const choose = async (id: string) => {
    set({ inputId: id })
    stopMic()
    await startMic(id || undefined)
  }
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line bg-panel px-6 py-4 phone:border-b-0 phone:px-4">
      <button
        type="button"
        className={button}
        disabled={status === 'starting'}
        onClick={() => (on ? stopMic() : startMic(inputId || undefined))}
      >
        {on ? 'Turn the mic off' : status === 'starting' ? 'Starting…' : 'Turn the mic on'}
      </button>
      {on && devices.length > 1 && (
        <Select
          label="Input"
          value={inputId}
          options={[['', 'Browser default'] as const, ...devices.map((d) => [d.id, d.label] as const)]}
          onChange={choose}
        />
      )}
      {on && (
        <div className="flex min-w-64 flex-col gap-1 text-sm text-muted">
          <span>Level{label ? ` · ${label}` : ''}</span>
          <div
            role="meter"
            aria-label="Input level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(toPercent(rms))}
            className="relative h-3 overflow-hidden rounded bg-bg"
          >
            <div className="h-full bg-accent" style={{ width: `${toPercent(rms)}%` }} />
            <div className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: `${toPercent(peak)}%` }} />
          </div>
        </div>
      )}
      {clipping && (
        <p role="alert" className="text-base text-ink">
          Clipping: turn the input gain down a little.
        </p>
      )}
      <p className="text-base text-muted">
        {latencyMs === null ? 'Latency not calibrated yet. ' : `Latency ${Math.round(latencyMs)} ms. `}
        <Link to="/rhythm?tab=calibrate" className="text-accent underline">
          {latencyMs === null ? 'Calibrate' : 'Recalibrate'}
        </Link>
      </p>
      <p className="w-full text-sm text-muted">
        Bluetooth headphones add delay: recalibrate with them on. If the input above shows the headset, pick
        the phone&rsquo;s mic (a headset mic drops the headphones into call quality).
      </p>
      {message && (
        <p role="alert" className="w-full text-base text-ink">
          {message}
        </p>
      )}
    </div>
  )
}
