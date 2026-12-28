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

/**
 * Brings `line` to the top of the free part of the screen, with `next` under it to read ahead. Nothing moves while
 * both are in view. When only one fits, the next one comes up as soon as `ahead` says the line is nearly over.
 */
export function follow(line: Element, next: Element | undefined, ahead: boolean, again = true) {
  const scroller = scrollerOf(line)
  const view = scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }
  const box = line.getBoundingClientRect()
  const x = box.left + box.width / 2
  const top = clear(x, view.top, 1)
  const bottom = clear(x, view.bottom, -1)
  const after = next?.getBoundingClientRect()
  const both = after && after.bottom - box.top <= bottom - top
  const aim = after && ahead && !both ? after : box
  const end = both ? after.bottom : aim.bottom
  if (bottom <= top || (aim.top >= top && end <= bottom)) return
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const moves = scroller ?? window
  moves.scrollBy({ top: aim.top - top - 8, behavior: still ? 'auto' : 'smooth' })
  // The scroll itself may have stuck something over the line (a transport that was further down): look once more.
  if (again)
    document.addEventListener('scrollend', () => follow(line, next, ahead, false), {
      once: true,
      capture: true,
    })
}
