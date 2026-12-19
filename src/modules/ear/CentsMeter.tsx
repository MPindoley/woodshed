import { IN_TUNE_CENTS } from '../../audio/check'
import { Meter } from '../../ui/Meter'

/** −50¢ to +50¢ around the target, the ±20¢ match zone hatched; `idle` names what it is listening for. */
export function CentsMeter({ cents, idle }: { cents: number | null; idle: string }) {
  return (
    <Meter
      value={cents}
      range={50}
      zone={IN_TUNE_CENTS}
      unit="¢"
      label={idle}
      words={['flat', 'in tune', 'sharp']}
    />
  )
}
