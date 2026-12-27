import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleKey } from './useKeys'

const el = (tagName: string, type = '') => ({ tagName, type, blur: vi.fn() })
const body = el('BODY')
const button = el('BUTTON', 'button')
const link = el('A')
const fold = el('SUMMARY')
const select = el('SELECT', 'select-one')
const slider = el('INPUT', 'range')
const checkbox = el('INPUT', 'checkbox')
const text = el('INPUT', 'text')
beforeEach(() => void vi.clearAllMocks())

/** Which handlers ran for a key pressed on `target`, and whether the control was kept from seeing it. */
function press(target: object, key: string, byPointer = false, more: Partial<KeyboardEvent> = {}) {
  const ran: string[] = []
  const handlers = Object.fromEntries(
    [' ', 'Enter', 'ArrowRight', 'ArrowLeft', 'ArrowUp'].map((k) => [k, () => void ran.push(k)]),
  )
  const preventDefault = vi.fn()
  handleKey({ key, target, preventDefault, ...more } as unknown as KeyboardEvent, handlers, byPointer)
  return { ran, taken: preventDefault.mock.calls.length > 0 }
}

describe('who gets a key', () => {
  it('drives the drill from anywhere on the page, a pedal’s Page Down and Page Up as → and ←', () => {
    expect(press(body, ' ').ran).toEqual([' '])
    expect(press(body, 'ArrowLeft').ran).toEqual(['ArrowLeft'])
    expect(press(body, 'PageDown')).toEqual({ ran: ['ArrowRight'], taken: true })
    expect(press(body, 'PageUp')).toEqual({ ran: ['ArrowLeft'], taken: true })
  })

  it('counts a held key once, and keeps its repeats from scrolling the page', () => {
    expect(press(body, 'PageDown', false, { repeat: true })).toEqual({ ran: [], taken: true })
    expect(press(body, ' ', false, { repeat: true })).toEqual({ ran: [], taken: true })
  })

  it('lets a held up or down arrow keep moving the tempo', () => {
    expect(press(body, 'ArrowUp', false, { repeat: true }).ran).toEqual(['ArrowUp'])
  })

  it('leaves keys no drill uses, and shortcuts, alone', () => {
    expect(press(body, 'Home')).toEqual({ ran: [], taken: false })
    expect(press(body, 'ArrowLeft', false, { altKey: true })).toEqual({ ran: [], taken: false })
  })

  it.each([select, slider, checkbox])('gives the pedal to the drill, whatever has the focus: %o', (el) => {
    for (const byPointer of [true, false]) {
      expect(press(el, 'PageDown', byPointer)).toEqual({ ran: ['ArrowRight'], taken: true })
      expect(press(el, 'PageUp', byPointer)).toEqual({ ran: ['ArrowLeft'], taken: true })
    }
  })

  it.each([select, slider, checkbox])('gives arrows and Space to the drill after a touch: %o', (el) => {
    for (const key of ['ArrowRight', 'ArrowLeft', ' '])
      expect(press(el, key, true)).toEqual({ ran: [key], taken: true })
  })

  it.each([select, slider])('leaves arrows to a dropdown or slider reached with Tab: %o', (el) => {
    for (const key of ['ArrowRight', 'ArrowLeft']) expect(press(el, key)).toEqual({ ran: [], taken: false })
  })

  it.each([button, link, fold, select, slider, checkbox])(
    'lets Space and Enter press a control reached with Tab, and leaves the focus on it: %o',
    (el) => {
      for (const key of [' ', 'Enter']) expect(press(el, key)).toEqual({ ran: [], taken: false })
      expect(el.blur).not.toHaveBeenCalled()
    },
  )

  it.each([button, link, fold, checkbox])('drives the drill with the arrows from there: %o', (el) => {
    for (const key of ['ArrowRight', 'ArrowLeft']) expect(press(el, key)).toEqual({ ran: [key], taken: true })
    expect(el.blur).not.toHaveBeenCalled()
  })

  it('drives the drill with Space after a click on a button, which lets go of the focus', () => {
    expect(press(button, ' ', true)).toEqual({ ran: [' '], taken: true })
    expect(button.blur).toHaveBeenCalled()
  })

  it.each([text, el('INPUT', 'number'), el('TEXTAREA'), { isContentEditable: true }])(
    'leaves every key to a text field: %o',
    (el) => {
      for (const key of [' ', 'ArrowRight', 'PageDown', 'PageUp'])
        for (const byPointer of [true, false])
          expect(press(el, key, byPointer)).toEqual({ ran: [], taken: false })
    },
  )
})
