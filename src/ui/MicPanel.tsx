import { Link } from 'react-router'
import { startMic, stopMic, useMic } from '../audio/mic'
import { Button } from './Button'
import { Select } from './Field'
import { useSettings } from './settings'

/** Input level on a −60 to 0 dBFS scale, as a percentage of the meter. */
const toPercent = (x: number) => Math.max(0, Math.min(100, ((20 * Math.log10(x + 1e-9) + 60) / 60) * 100))
// shortcut: a fixed "good level" of −30 to −12 dBFS RMS for a guitar note; tune it with Matt's interface.
const GOOD = [toPercent(10 ** (-30 / 20)), toPercent(10 ** (-12 / 20))] as const

/** Mic or interface input: on/off, device, level meter with a target zone, clip light, latency. */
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
    <div className="flex flex-col gap-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-base">
          <span className="font-extrabold">{on ? 'On' : status === 'starting' ? 'Starting…' : 'Off'}</span>
          {on && label && <span className="text-muted"> · {label}</span>}
        </p>
        <Button
          variant={on ? 'secondary' : 'primary'}
          disabled={status === 'starting'}
          onClick={() => (on ? stopMic() : startMic(inputId || undefined))}
        >
          {on ? 'Turn the mic off' : 'Turn the mic on'}
        </Button>
      </div>
      {message && (
        <p role="alert" className="text-base text-ink">
          {message}
        </p>
      )}
      {on && devices.length > 1 && (
        <Select
          label="Input"
          value={inputId}
          options={[['', 'Browser default'] as const, ...devices.map((d) => [d.id, d.label] as const)]}
          onChange={choose}
        />
      )}
      {on && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-muted">Level</span>
            <span
              className={`flex items-center gap-1.5 text-sm ${clipping ? 'font-extrabold text-ink' : 'text-muted'}`}
            >
              <span
                aria-hidden
                className={`size-3 rotate-45 border-[1.5px] border-current ${clipping ? 'bg-current' : ''}`}
              />
              {clipping ? 'Clipping' : 'No clipping'}
            </span>
          </div>
          <div
            role="meter"
            aria-label="Input level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(toPercent(rms))}
            aria-valuetext={`${Math.round(toPercent(rms))}%${clipping ? ', clipping' : ''}`}
            className="relative h-6 border border-rule"
          >
            <span
              className="hatch absolute inset-y-0 border-x border-rule"
              style={{ left: `${GOOD[0]}%`, right: `${100 - GOOD[1]}%` }}
            />
            <span className="absolute inset-y-1 left-0 bg-ink" style={{ width: `${toPercent(rms)}%` }} />
            <span className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${toPercent(peak)}%` }} />
          </div>
          <div className="relative h-4 text-xs text-muted" aria-hidden>
            <span className="absolute left-0">quiet</span>
            <span className="absolute -translate-x-1/2" style={{ left: `${(GOOD[0] + GOOD[1]) / 2}%` }}>
              good level
            </span>
            <span className="absolute right-0">loud</span>
          </div>
        </div>
      )}
      {clipping && (
        <p role="alert" className="text-base font-semibold text-ink">
          Clipping: turn the input gain down a little.
        </p>
      )}
      <p className="border-t border-line pt-2 text-base">
        {latencyMs === null ? 'Latency not calibrated yet. ' : `Latency ${Math.round(latencyMs)} ms. `}
        <Link
          to="/rhythm?tab=calibrate"
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {latencyMs === null ? 'Calibrate' : 'Recalibrate'}
        </Link>
      </p>
      <p className="text-base text-muted">
        Bluetooth headphones add delay: recalibrate with them on. If the input above shows the headset, pick
        this device&rsquo;s own mic (a headset mic drops the headphones into call quality).
      </p>
    </div>
  )
}
