import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  lockPlatform,
  lockSettings,
  locksOn,
  onLockSettings,
  saveLockSettings,
  setLockPlatform,
  trackLeaving,
  type LockEvent,
  type LockPlatform,
  type LockSettings,
} from './lock'

const on: LockSettings = { on: true, margin: 60_000, secure: false, offered: false }
const events: LockEvent[] = [
  { kind: 'start' },
  { kind: 'screenOff' },
  { kind: 'sessionLocked' },
  { kind: 'closeNow' },
  { kind: 'left', at: 1_000 },
  { kind: 'back', at: 999_000 },
  { kind: 'idle', since: 0, now: 999_000 },
  { kind: 'dialogOpened' },
  { kind: 'dialogClosed' },
]

beforeEach(() => {
  vi.useFakeTimers()
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  })
})

describe('the lock settings', () => {
  it('start off, with a minute of margin', () => {
    expect(lockSettings()).toEqual({ on: false, margin: 60_000, secure: false, offered: false })
  })

  it('saves and tells', () => {
    const fn = vi.fn()
    const stop = onLockSettings(fn)
    saveLockSettings({ on: true })
    expect(lockSettings().on).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
    stop()
    saveLockSettings({ secure: true })
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('hands the settings to the platform without waiting', () => {
    const setSettings = vi.fn(() => Promise.resolve())
    setLockPlatform({ ...lockPlatform(), setSettings })
    saveLockSettings({ on: true, margin: 300_000 })
    expect(setSettings).toHaveBeenCalledWith({ on: true, margin: 300_000, secure: false, offered: false })
    setLockPlatform(webLike())
  })

  it('the web platform is unavailable and does nothing', async () => {
    setLockPlatform(webLike())
    const p = lockPlatform()
    expect(p.kind).toBe('web')
    expect(await p.available()).toBe(false)
    expect(await p.ask('x')).toBe(false)
  })
})

function webLike(): LockPlatform {
  return {
    kind: 'web',
    available: async () => false,
    ask: async () => false,
    setSettings: async () => {},
    onLock: () => () => {},
    painted: async () => {},
    dialog: () => {},
  }
}

describe('when it locks', () => {
  it('off never locks', () => {
    for (const e of events) expect(locksOn(e, { ...on, on: false }, true, 1_000)).toBe(false)
  })

  it('does not lock if the device has no lock of its own', () => {
    for (const e of events) expect(locksOn(e, on, false, 1_000)).toBe(false)
  })

  it('locks on start, screen off, Windows locked and close now', () => {
    for (const kind of ['start', 'screenOff', 'sessionLocked', 'closeNow'] as const) {
      expect(locksOn({ kind }, on, true, null)).toBe(true)
    }
  })

  it('on coming back, by the margin', () => {
    expect(locksOn({ kind: 'back', at: 61_000 }, on, true, 1_000)).toBe(false)
    expect(locksOn({ kind: 'back', at: 61_001 }, on, true, 1_000)).toBe(true)
    expect(locksOn({ kind: 'back', at: 1_001 }, { ...on, margin: 0 }, true, 1_000)).toBe(true)
    expect(locksOn({ kind: 'back', at: 300_999 }, { ...on, margin: 300_000 }, true, 1_000)).toBe(false)
  })

  it('coming back without having left does not lock', () => {
    expect(locksOn({ kind: 'back', at: 999_000 }, on, true, null)).toBe(false)
  })

  it('five minutes without use', () => {
    expect(locksOn({ kind: 'idle', since: 0, now: 300_000 }, on, true, null)).toBe(true)
    expect(locksOn({ kind: 'idle', since: 0, now: 299_999 }, on, true, null)).toBe(false)
  })
})

describe('trackLeaving', () => {
  it('remembers when it was left and forgets on coming back', () => {
    const t = trackLeaving()
    expect(t.leftAt()).toBeNull()
    t.see({ kind: 'left', at: 5 })
    expect(t.leftAt()).toBe(5)
    t.see({ kind: 'back', at: 9 })
    expect(t.leftAt()).toBeNull()
  })

  it('a dialog of Servos does not count as leaving', () => {
    const t = trackLeaving()
    t.see({ kind: 'dialogOpened' })
    t.see({ kind: 'left', at: 5 })
    expect(t.leftAt()).toBeNull()
    t.see({ kind: 'dialogClosed' })
    t.see({ kind: 'left', at: 7 })
    expect(t.leftAt()).toBe(7)
  })
})
