import { useEffect, useRef } from 'react'
import { signatureOf } from '../../theory/keys'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'

/** The signature on a treble staff. VexFlow loads only when a card is shown its answer. */
function Staff({ tonic }: { tonic: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    import('vexflow/bravura')
      .then(async ({ Renderer, Stave }) => {
        await document.fonts.ready // drawn before the music font is in, the signs sit in the wrong place
        const el = ref.current
        if (!live || !el) return
        el.replaceChildren()
        const renderer = new Renderer(el, Renderer.Backends.SVG)
        renderer.resize(200, 100)
        const ctx = renderer.getContext()
        ctx.setFillStyle('currentColor')
        ctx.setStrokeStyle('var(--color-rule)')
        new Stave(1, 0, 198).addClef('treble').addKeySignature(tonic).setContext(ctx).draw()
      })
      .catch((e) => console.warn('Could not draw the key signature', e)) // the answer is there in words
    return () => void (live = false)
  }, [tonic])
  return <div ref={ref} aria-hidden className="h-[100px] text-ink" />
}

/** A key-signature card: say how many sharps or flats and which; ← shows them, → got it. */
export function SignatureCard({ tonic, onNext }: { tonic: string; onNext: (ok: boolean) => void }) {
  const signs = signatureOf(tonic)
  const drill = useDrill(onNext, () => {}, { exercise: 'review-signature', item: `${tonic} major` })
  const kind = signs[0]?.endsWith('b') ? 'flat' : 'sharp'
  return (
    <Page title="Review">
      <DrillCard
        drill={drill}
        tally={false}
        hint="Say them in order, then show the answer."
        prompt={`How many sharps or flats has ${music(tonic)} major, and which?`}
        answer={
          signs.length
            ? `${signs.length} ${kind}${signs.length > 1 ? 's' : ''}: ${music(signs.join(' '))}`
            : 'none, no sharps or flats'
        }
      />
      {drill.revealed && <Staff tonic={tonic} />}
    </Page>
  )
}
