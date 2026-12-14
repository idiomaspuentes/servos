import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../i18n/es.json'
import { holdArrivals } from './arriving'
import { isLocked, lockedAtStart, LockGate, lockNow, LockView, resetLockGateForTests, verifyOpening } from './LockGate'
import { lockPlatform, saveLockSettings, setLockPlatform, type LockPlatform } from './lock'

vi.mock('../i18n/i18n', () => ({
  useT: () => (key: string) => (es as Record<string, string>)[key] ?? key,
}))

const platform = (over: Partial<LockPlatform> = {}): LockPlatform => ({
  kind: 'web',
  available: async () => false,
  ask: async () => false,
  setSettings: async () => {},
  onLock: () => () => {},
  painted: async () => {},
  dialog: () => {},
  state: async () => null,
  ...over,
})

beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  })
  setLockPlatform(platform())
})
afterEach(() => holdArrivals(false))

describe('the lock screen', () => {
  it('the view only has the mark and Abrir', () => {
    const html = renderToStaticMarkup(<LockView onOpen={() => {}} />)
    expect(html).toContain('Abrir')
    expect(html).toContain('brand-mark')
    expect(html).not.toMatch(/Servos/i)
  })

  it('locked at start covers and leaves the app inert', () => {
    saveLockSettings({ on: true })
    const html = renderToStaticMarkup(
      <LockGate>
        <p>Jonás</p>
      </LockGate>
    )
    expect(html).toContain('lock-view')
    expect(html).toMatch(/<div[^>]*aria-hidden="true"[^>]*inert=""[^>]*><p>Jonás<\/p>/)
    expect(isLocked()).toBe(true)
  })

  it('keeps a failed check distinct from a removed credential, and checks again on retry', async () => {
    const available = vi.fn().mockRejectedValueOnce(new Error('IPC')).mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    const ask = vi.fn(async () => false)
    const remember = vi.fn()
    setLockPlatform(platform({ kind: 'desktop', available, ask }))
    await expect(verifyOpening('open', remember)).rejects.toThrow('IPC')
    expect(remember).not.toHaveBeenCalled()
    expect(await verifyOpening('open', remember)).toBe(false)
    expect(remember).toHaveBeenLastCalledWith(true)
    expect(await verifyOpening('open', remember)).toBe(true)
    expect(remember).toHaveBeenLastCalledWith(false)
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('off does not cover', () => {
    const html = renderToStaticMarkup(
      <LockGate>
        <p>Jonás</p>
      </LockGate>
    )
    expect(html).not.toContain('lock-view')
    expect(html).not.toContain('inert')
    expect(isLocked()).toBe(false)
  })

  it('on the phone the native side decides: not locked at start by the page', () => {
    setLockPlatform(platform({ kind: 'phone' }))
    saveLockSettings({ on: true })
    expect(lockedAtStart()).toBe(false)
    expect(lockPlatform().kind).toBe('phone')
  })

  it('lockNow does nothing on a device without a lock of its own', () => {
    setLockPlatform(platform({ kind: 'desktop', available: async () => false }))
    resetLockGateForTests(false)
    lockNow()
    expect(isLocked()).toBe(false)
  })

  it('lockNow does nothing before available() has answered, and locks once it has', () => {
    setLockPlatform(platform({ kind: 'phone' }))
    resetLockGateForTests()
    lockNow()
    expect(isLocked()).toBe(false)
    resetLockGateForTests(true)
    lockNow()
    expect(isLocked()).toBe(true)
    resetLockGateForTests()
  })
})
