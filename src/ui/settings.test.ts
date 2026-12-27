import { expect, it, vi } from 'vitest'

it('keeps every stored setting when it moves to version 3, and fills the new ones with defaults', async () => {
  const v2 = { labels: 'notes', capo: 3, wood: 'maple', latencyMs: 42, sessionMinutes: 40, freeDay: 6 }
  const store = new Map([['woodshed-settings', JSON.stringify({ state: v2, version: 2 })]])
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }
  vi.stubGlobal('window', { localStorage })
  const { useSettings } = await import('./settings')
  expect(useSettings.getState()).toMatchObject({
    ...v2,
    hint: 'full',
    stage: null,
    placed: null,
    focus: null,
    capstoneDay: 4,
    declined: null,
    stageSince: null,
  })
  expect(JSON.parse(store.get('woodshed-settings')!).version).toBe(3)
  vi.unstubAllGlobals()
})

it('picks up settings changed in another tab, so saving here keeps them', async () => {
  vi.resetModules()
  const store = new Map<string, string>()
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  }
  vi.stubGlobal('window', { localStorage })
  const heard: ((e: { key: string | null }) => void)[] = []
  vi.stubGlobal('addEventListener', (type: string, fn: (typeof heard)[number]) => {
    if (type === 'storage') heard.push(fn)
  })
  const { useSettings } = await import('./settings')
  const saved = () => JSON.parse(store.get('woodshed-settings')!) as { state: object; version: number }
  useSettings.getState().set({ capo: 2 })
  const { state, version } = saved()
  store.set('woodshed-settings', JSON.stringify({ state: { ...state, sessionMinutes: 40 }, version }))
  heard.forEach((fn) => fn({ key: 'woodshed-settings' }))
  useSettings.getState().set({ guitar: 'acoustic' })
  expect(saved().state).toMatchObject({ capo: 2, sessionMinutes: 40, guitar: 'acoustic' })
  vi.unstubAllGlobals()
})

it('stamps the day a stage begins, whoever sets it, and only when it changes', async () => {
  const { useSettings } = await import('./settings')
  vi.useFakeTimers({ now: new Date(2026, 11, 18, 20) })
  useSettings.getState().set({ stage: 3 })
  expect(useSettings.getState().stageSince).toBe('2026-12-18')
  vi.setSystemTime(new Date(2026, 11, 22, 20))
  useSettings.getState().set({ stage: 3, placed: 3 })
  expect(useSettings.getState()).toMatchObject({ placed: 3, stageSince: '2026-12-18' })
  useSettings.getState().set({ capo: 2 })
  expect(useSettings.getState().stageSince).toBe('2026-12-18')
  useSettings.getState().set({ stage: 4 })
  expect(useSettings.getState().stageSince).toBe('2026-12-22')
  vi.useRealTimers()
})
