import { describe, expect, it, vi } from 'vitest'

const calls: Array<[string, unknown]> = []
const handles: Array<{ remove: ReturnType<typeof vi.fn> }> = []
let listener: (() => void) | undefined
const plugin = {
  available: async () => ({ available: true }),
  ask: async (o: unknown) => (calls.push(['ask', o]), { passed: true }),
  setSettings: async (o: unknown) => void calls.push(['setSettings', o]),
  painted: async () => void calls.push(['painted', null]),
  dialog: async (o: unknown) => void calls.push(['dialog', o]),
  state: async () => ({ locked: true, on: true, margin: 60_000, secure: false }),
  addListener: async (name: string, fn: () => void) => {
    calls.push(['addListener', name])
    listener = fn
    const h = { remove: vi.fn(async () => {}) }
    handles.push(h)
    return h
  },
}
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }))

import { phoneLock, platformFor } from './lockPhone'

describe('platformFor', () => {
  it('fuera del teléfono no se usa', () => {
    expect(platformFor('web').kind).toBe('web')
    expect(platformFor('phone').kind).toBe('phone')
  })
})

describe('phoneLock', () => {
  it('passes the calls to the plugin', async () => {
    const p = phoneLock()
    expect(await p.available()).toBe(true)
    expect(await p.ask('why')).toBe(true)
    expect(await p.state()).toEqual({ locked: true, on: true, margin: 60_000, secure: false })
    await p.setSettings({ on: true, margin: 0, secure: true, offered: true })
    expect(calls).toContainEqual(['ask', { reason: 'why' }])
    expect(calls).toContainEqual(['setSettings', { on: true, margin: 0, secure: true }])
  })

  it('onLock gives back a synchronous stop that removes the handle', async () => {
    const fn = vi.fn()
    const stop = phoneLock().onLock(fn)
    await new Promise((r) => setTimeout(r, 0))
    listener?.()
    expect(fn).toHaveBeenCalledTimes(1)
    stop()
    await new Promise((r) => setTimeout(r, 0))
    expect(handles[0].remove).toHaveBeenCalled()
  })

  it('a stop called before the handle arrives still removes it', async () => {
    const stop = phoneLock().onLock(() => {})
    stop()
    await new Promise((r) => setTimeout(r, 0))
    expect(handles[handles.length - 1].remove).toHaveBeenCalled()
  })
})
