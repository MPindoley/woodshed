import { describe, expect, it, vi } from 'vitest'
import { handleKey } from './useKeys'

const body = { tagName: 'BODY' }
const select = { tagName: 'SELECT', type: 'select-one' }
const slider = { tagName: 'INPUT', type: 'range' }
const checkbox = { tagName: 'INPUT', type: 'checkbox' }
const text = { tagName: 'INPUT', type: 'text' }

/** Which of ' ', → and ← ran for a key pressed on `target`, and whether the control was kept from seeing it. */
function press(target: object, key: string, byPointer = false, more: Partial<KeyboardEvent> = {}) {
  const ran: string[] = []
  const handlers = Object.fromEntries(
    [' ', 'ArrowRight', 'ArrowLeft'].map((k) => [k, () => void ran.push(k)]),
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

  it('leaves keys no drill uses, and shortcuts, alone', () => {
    expect(press(body, 'ArrowUp')).toEqual({ ran: [], taken: false })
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

  it.each([select, slider, checkbox])('leaves arrows and Space to a control reached with Tab: %o', (el) => {
    for (const key of ['ArrowRight', 'ArrowLeft', ' '])
      expect(press(el, key, false)).toEqual({ ran: [], taken: false })
  })

  it.each([text, { tagName: 'INPUT', type: 'number' }, { tagName: 'TEXTAREA' }, { isContentEditable: true }])(
    'leaves every key to a text field: %o',
    (el) => {
      for (const key of [' ', 'ArrowRight', 'PageDown', 'PageUp'])
        for (const byPointer of [true, false])
          expect(press(el, key, byPointer)).toEqual({ ran: [], taken: false })
    },
  )
})
