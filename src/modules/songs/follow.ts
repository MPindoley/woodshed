import { useEffect, useState } from 'react'

// Keeping the line that is played on the screen, clear of whatever is stuck to its edges.

/** What scrolls the sheet: the page itself on a phone, its task column on wider screens. */
export function scrollerOf(el: Element): Element | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p
  return null
}

/** From an edge of the view inwards, past everything sticky or fixed there (band, transport, neck, tab bar). */
function clear(x: number, edge: number, inward: 1 | -1) {
  let y = edge
  for (let i = 0; i < 6; i++) {
    let el = document.elementFromPoint(x, y + inward)
    while (el && !/sticky|fixed/.test(getComputedStyle(el).position)) el = el.parentElement
    if (!el) break
    const box = el.getBoundingClientRect()
    y = inward > 0 ? box.bottom : box.top
  }
  return y
}

/** Room left over the line it scrolls to; and how much of its top, a section's name, one that is too high gives up. */
const GAP = 8
const NAME = 30

/**
 * Keeps the line that is played on the screen, until he scrolls the page himself: then it stays where he put it until
 * that line is back in view, or play starts again.
 */
function follower() {
  /** He has scrolled the page off the line: any scroll that isn't one of `ours`, as a screen reader's has no key or touch. */
  let away = false
  let ours = false
  let page: Element | null = null
  /** The second look the last scroll still owes. */
  let look: AbortController | undefined

  const start = () => {
    away = ours = false
    const off = new AbortController()
    const on = { capture: true, passive: true, signal: off.signal }
    const moved = ({ target }: Event) =>
      target === page || (target === document && page === document.scrollingElement)
    document.addEventListener('scroll', (e) => void (away ||= !ours && moved(e)), on)
    document.addEventListener('scrollend', (e) => void (ours &&= !moved(e)), on)
    // His hand on the page takes over a scroll of ours that is still under way.
    for (const his of ['wheel', 'touchmove', 'keydown'])
      window.addEventListener(his, () => void (ours = false), on)
    return () => {
      off.abort()
      look?.abort()
    }
  }

  /**
   * Shows `line`, with `next` (over it, where the music jumps back) to read ahead. Nothing moves while both are in view.
   * When only one fits, the next one comes up as soon as `ahead` says the line is nearly over.
   */
  const follow = (line: Element, next: Element | undefined, ahead: boolean, again = true) => {
    look?.abort()
    const scroller = scrollerOf(line)
    page = scroller ?? document.scrollingElement!
    const view = scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }
    const box = line.getBoundingClientRect()
    const x = box.left + box.width / 2
    const top = clear(x, view.top, 1)
    const bottom = clear(x, view.bottom, -1)
    const room = bottom - top
    if (room <= 0) return
    // A line higher than the room is as good as in view when it fills half of it.
    const seen = Math.min(box.bottom, bottom) - Math.max(box.top, top)
    away &&= seen < (box.height > room ? room / 2 : box.height - 1)
    if (away) return
    const after = next?.getBoundingClientRect()
    const both = after && { top: Math.min(box.top, after.top), bottom: Math.max(box.bottom, after.bottom) }
    const aim = both && both.bottom - both.top <= room ? both : after && ahead ? after : box
    if (aim.top >= top && aim.bottom <= bottom) return
    const gap = Math.max(-NAME, Math.min(GAP, room - (aim.bottom - aim.top)))
    const end = page.scrollHeight - page.clientHeight
    const by = Math.max(-page.scrollTop, Math.min(end - page.scrollTop, aim.top - top - gap))
    // A scroll that moves nothing never ends: its second look would pull the page back after the next one.
    if (Math.abs(by) < 1) return
    ours = true
    // Over more than a screen (from the end back to the top) a glide takes longer than the beat it has.
    const jump = Math.abs(by) > page.clientHeight || matchMedia('(prefers-reduced-motion: reduce)').matches
    page.scrollBy({ top: by, behavior: jump ? 'auto' : 'smooth' })
    // The scroll itself may have stuck something over the line (a transport that was further down): look once more.
    if (!again) return
    look = new AbortController()
    document.addEventListener('scrollend', () => follow(line, next, ahead, false), {
      once: true,
      capture: true,
      signal: look.signal,
    })
  }
  return { start, follow }
}

/** `follow(line, next, ahead)` for a sheet that plays. */
export function useFollow(playing: boolean) {
  const [{ start, follow }] = useState(follower)
  useEffect(() => (playing ? start() : undefined), [start, playing])
  return follow
}
