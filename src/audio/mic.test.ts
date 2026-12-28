import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openInput, type OpenInput } from './input'
import { onStrum, startMic, stopMic, useMic } from './mic'

vi.mock('./input', () => ({ openInput: vi.fn(), audioInputs: () => Promise.resolve([]) }))
const open = vi.mocked(openInput)
const input = () => ({ label: 'Mic', spectrum: vi.fn(), record: vi.fn(), stop: vi.fn() }) satisfies OpenInput
const state = () => useMic.getState()

beforeEach(() => {
  stopMic()
  open.mockReset()
})

describe('a mic that will not open', () => {
  it('says how to allow it again when it is blocked, in the browser and in the installed app', async () => {
    open.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'))
    await startMic()
    expect(state().status).toBe('blocked')
    expect(state().message).toMatch(/address bar.*installed app.*App info, Permissions, Microphone/)
  })

  it('says so when there is no mic, or the chosen one is gone', async () => {
    for (const name of ['NotFoundError', 'OverconstrainedError']) {
      open.mockRejectedValue(new DOMException('', name))
      await startMic()
      expect(state()).toMatchObject({ status: 'off', message: expect.stringMatching(/^No mic found/) })
    }
  })
})

describe('a mic that stops by itself (a phone call, an unplugged interface)', () => {
  it('shows as off with the reason, and can be turned on again', async () => {
    const first = input()
    open.mockResolvedValue(first)
    await startMic()
    expect(state().status).toBe('on')
    open.mock.calls[0]![2]()
    expect(first.stop).toHaveBeenCalled()
    expect(state()).toMatchObject({ status: 'off', message: expect.stringMatching(/^The mic stopped/) })
    await startMic()
    expect(state()).toMatchObject({ status: 'on', message: '' })
    stopMic()
    expect(state()).toMatchObject({ status: 'off', message: '' })
  })
})

describe('strums asked for', () => {
  it('has every strum analysed only while someone wants every one', async () => {
    const mic = input()
    open.mockResolvedValue(mic)
    const trainer = onStrum(() => {})
    await startMic()
    expect(mic.spectrum).toHaveBeenLastCalledWith(true, false)
    const comping = onStrum(() => {}, true)
    expect(mic.spectrum).toHaveBeenLastCalledWith(true, true)
    comping()
    expect(mic.spectrum).toHaveBeenLastCalledWith(true, false)
    trainer()
    expect(mic.spectrum).toHaveBeenLastCalledWith(false, false)
  })
})
