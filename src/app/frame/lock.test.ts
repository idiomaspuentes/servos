import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  adoptLockSettings,
  leaving,
  withDialog,
  withCredential,
  DIALOG_GRACE_MS,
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
  { kind: 'credentialOpened' },
  { kind: 'credentialClosed' },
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

  it('a computer is told the saved settings at start, the phone is not', () => {
    localStorage.setItem('servos.bloqueo', JSON.stringify({ on: true, secure: true }))
    const setSettings = vi.fn(() => Promise.resolve())
    setLockPlatform({ ...lockPlatform(), kind: 'phone', setSettings })
    expect(setSettings).not.toHaveBeenCalled()
    setLockPlatform({ ...lockPlatform(), kind: 'desktop', setSettings })
    expect(setSettings).toHaveBeenCalledWith(expect.objectContaining({ on: true, secure: true }))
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
    state: async () => null,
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

describe('stored margin', () => {
  it('a margin that is none of the three reads as one minute', () => {
    localStorage.setItem('servos.bloqueo', JSON.stringify({ on: true, margin: 12 }))
    expect(lockSettings().margin).toBe(60_000)
    localStorage.setItem('servos.bloqueo', JSON.stringify({ on: true, margin: 300_000 }))
    expect(lockSettings().margin).toBe(300_000)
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

  it('the credential prompt does not count as leaving', () => {
    const t = trackLeaving()
    t.see({ kind: 'credentialOpened' })
    t.see({ kind: 'left', at: 5 })
    expect(t.leftAt()).toBeNull()
    t.see({ kind: 'credentialClosed' })
    t.see({ kind: 'left', at: 7 })
    expect(t.leftAt()).toBe(7)
    expect(t.dialogLeft()).toBe(false)
  })

  it('another dialog of Servos is recorded, marked as a dialog leaving', () => {
    const t = trackLeaving()
    t.see({ kind: 'dialogOpened' })
    t.see({ kind: 'left', at: 5 })
    expect(t.leftAt()).toBe(5)
    expect(t.dialogLeft()).toBe(true)
    t.see({ kind: 'back', at: 9 })
    expect(t.dialogLeft()).toBe(false)
    t.see({ kind: 'dialogClosed' })
    t.see({ kind: 'left', at: 12 })
    expect(t.dialogLeft()).toBe(false)
  })
})

describe('locksOn after a dialog of Servos', () => {
  it('asks only after max(margin, grace)', () => {
    const now = (at: number, margin: 0 | 60_000 | 300_000) => locksOn({ kind: 'back', at }, { ...on, margin }, true, 0, true)
    expect(now(DIALOG_GRACE_MS, 0)).toBe(false)
    expect(now(DIALOG_GRACE_MS + 1, 0)).toBe(true)
    expect(now(DIALOG_GRACE_MS + 1, 60_000)).toBe(true)
    expect(now(300_000, 300_000)).toBe(false)
    expect(now(300_001, 300_000)).toBe(true)
  })

  it('a leaving that was not for a dialog keeps the plain margin', () => {
    expect(locksOn({ kind: 'back', at: 1 }, { ...on, margin: 0 }, true, 0, false)).toBe(true)
  })
})

describe('adopting and dialogs', () => {
  it('adopting keeps and tells but does not hand back to the platform', () => {
    const setSettings = vi.fn(() => Promise.resolve())
    setLockPlatform({ ...webLike(), setSettings })
    const fn = vi.fn()
    const stop = onLockSettings(fn)
    adoptLockSettings({ on: true, secure: true })
    stop()
    expect(lockSettings()).toMatchObject({ on: true, secure: true })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(setSettings).not.toHaveBeenCalled()
    setLockPlatform(webLike())
  })

  it('withDialog tells the platform and the tracker, even if it fails', async () => {
    const dialog = vi.fn()
    setLockPlatform({ ...webLike(), dialog })
    let during: number | null = -1
    await expect(
      withDialog(async () => {
        leaving.see({ kind: 'left', at: 5 })
        during = leaving.leftAt()
        throw new Error('x')
      })
    ).rejects.toThrow('x')
    expect(during).toBe(5)
    expect(leaving.dialogLeft()).toBe(true)
    leaving.see({ kind: 'back', at: 6 })
    expect(dialog.mock.calls).toEqual([[true], [false]])
    expect(leaving.dialogLeft()).toBe(false)
    leaving.see({ kind: 'left', at: 8 })
    expect(leaving.leftAt()).toBe(8)
    leaving.see({ kind: 'back', at: 9 })
    setLockPlatform(webLike())
  })

  it('withDialog is counted: two at once open and close the platform once', async () => {
    const dialog = vi.fn()
    setLockPlatform({ ...webLike(), dialog })
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const a = withDialog(() => gate)
    const b = withDialog(() => gate)
    expect(dialog.mock.calls).toEqual([[true]])
    release()
    await Promise.all([a, b])
    expect(dialog.mock.calls).toEqual([[true], [false]])
    leaving.see({ kind: 'left', at: 3 })
    expect(leaving.leftAt()).toBe(3)
    leaving.see({ kind: 'back', at: 4 })
    setLockPlatform(webLike())
  })

  it('withCredential tells only the tracker, so leaving for it is not recorded', async () => {
    const dialog = vi.fn()
    setLockPlatform({ ...webLike(), dialog })
    await withCredential(async () => {
      leaving.see({ kind: 'left', at: 5 })
    })
    expect(leaving.leftAt()).toBeNull()
    expect(dialog).not.toHaveBeenCalled()
    setLockPlatform(webLike())
  })

  it('a throwing platform.dialog does not leave the counter stuck', async () => {
    setLockPlatform({ ...webLike(), dialog: () => { throw new Error('x') } })
    await expect(withDialog(async () => 1)).rejects.toThrow('x')
    const dialog = vi.fn()
    setLockPlatform({ ...webLike(), dialog })
    await withDialog(async () => 1)
    expect(dialog.mock.calls).toEqual([[true], [false]])
    leaving.see({ kind: 'back', at: 1 })
    setLockPlatform(webLike())
  })
})
