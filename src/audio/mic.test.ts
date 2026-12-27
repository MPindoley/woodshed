import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openInput } from './input'
import { startMic, stopMic, useMic } from './mic'

vi.mock('./input', () => ({ openInput: vi.fn(), audioInputs: () => Promise.resolve([]) }))
const open = vi.mocked(openInput)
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
