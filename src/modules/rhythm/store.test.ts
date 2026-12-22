import { expect, it, vi } from 'vitest'

it('moves a version 1 strum/scratch grid to strokes and keeps every other setting', async () => {
  const v1 = { bpm: 92, beats: 3, motionBpm: 64, pattern: [true, false, true, true] }
  const store = new Map([['woodshed-rhythm', JSON.stringify({ state: v1, version: 1 })]])
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }
  vi.stubGlobal('window', { localStorage })
  const { useRhythm } = await import('./store')
  expect(useRhythm.getState()).toMatchObject({
    bpm: 92,
    beats: 3,
    motionBpm: 64,
    pattern: ['strum', 'mute', 'strum', 'strum'],
    swing: 50,
    grouped: false,
    comp: 'stabs',
  })
  expect(JSON.parse(store.get('woodshed-rhythm')!).version).toBe(2)
  vi.unstubAllGlobals()
})
