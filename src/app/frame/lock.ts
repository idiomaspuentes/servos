/**
 * The app lock's rule (design: the lock and no-screenshots): what the person chose, and when Servos asks for the
 * device's own lock again. Pure and platform-free; the phone and the computer plug in through `LockPlatform`.
 */

export type Margin = 0 | 60_000 | 300_000
export const MARGINS: Margin[] = [0, 60_000, 300_000]
/** How long without use before the lock comes back. */
export const IDLE_MS = 300_000

export interface LockSettings {
  on: boolean
  margin: Margin
  /** No screenshots, and the recent-apps view hides the work. */
  secure: boolean
  /** Whether the lock was offered already (page only). */
  offered: boolean
}

const KEY = 'servos.bloqueo'
const defaults: LockSettings = { on: false, margin: 60_000, secure: false, offered: false }
const listeners = new Set<() => void>()

export function lockSettings(): LockSettings {
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) }
  } catch {
    return { ...defaults }
  }
}

/** Keeps the change, tells the listeners and the platform (without waiting for it). */
export function saveLockSettings(change: Partial<LockSettings>): void {
  const next = keep(change)
  void lockPlatform().setSettings(next).catch(() => {})
}

/**
 * Takes in what the platform says (the phone's native side decides), keeping it and telling the listeners but not
 * handing it back to the platform.
 */
export function adoptLockSettings(change: Partial<LockSettings>): void {
  keep(change)
}

function keep(change: Partial<LockSettings>): LockSettings {
  const next = { ...lockSettings(), ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* kept for this visit */
  }
  listeners.forEach((fn) => fn())
  return next
}

/** Tells when the lock settings change; gives back how to stop. */
export function onLockSettings(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export type LockEvent =
  | { kind: 'start' }
  | { kind: 'screenOff' }
  | { kind: 'sessionLocked' }
  | { kind: 'closeNow' }
  | { kind: 'left'; at: number }
  | { kind: 'back'; at: number }
  | { kind: 'idle'; since: number; now: number }
  | { kind: 'dialogOpened' }
  | { kind: 'dialogClosed' }

/**
 * Whether this event locks, given the settings, whether the device has its own lock, and when Servos was left (null if
 * it was not, or if the leaving was a dialog of Servos).
 */
export function locksOn(e: LockEvent, s: LockSettings, deviceHasLock: boolean, leftAt: number | null): boolean {
  if (!s.on || !deviceHasLock) return false
  switch (e.kind) {
    case 'start':
    case 'screenOff':
    case 'sessionLocked':
    case 'closeNow':
      return true
    case 'back':
      return leftAt !== null && e.at - leftAt > s.margin
    case 'idle':
      return e.now - e.since >= IDLE_MS
    default:
      return false
  }
}

/** Remembers when Servos was left, ignoring the leaving that a dialog of Servos causes; forgets it on coming back. */
export function trackLeaving(): { see(e: LockEvent): void; leftAt(): number | null } {
  let left: number | null = null
  let inDialog = false
  return {
    see(e) {
      if (e.kind === 'dialogOpened') inDialog = true
      else if (e.kind === 'dialogClosed') inDialog = false
      else if (e.kind === 'left' && !inDialog) left = e.at
      else if (e.kind === 'back') left = null
    },
    leftAt: () => left,
  }
}

/** One tracker for the page, so the lock screen and the dialogs of Servos see the same leaving. */
const tracker = trackLeaving()
export const leaving = tracker

export interface LockPlatform {
  kind: 'phone' | 'desktop' | 'web'
  available(): Promise<boolean>
  ask(reason: string): Promise<boolean>
  setSettings(s: LockSettings): Promise<void>
  /** Phone: the native side tells when to lock; desktop: Windows locked. */
  onLock(fn: () => void): () => void
  /** Phone: the page drew its lock screen, the native cover may go. Desktop and web: nothing. */
  painted(): Promise<void>
  /** A dialog of Servos (the credential, saving, sharing) is open: leaving for it does not count. */
  dialog(open: boolean): void
  /** Phone: what the native side decided (locked now, and the settings it holds); the others: null. */
  state(): Promise<{ locked: boolean; on: boolean; margin: Margin; secure: boolean } | null>
}

export const webLock: LockPlatform = {
  kind: 'web',
  available: async () => false,
  ask: async () => false,
  setSettings: async () => {},
  onLock: () => () => {},
  painted: async () => {},
  dialog: () => {},
  state: async () => null,
}

let platform: LockPlatform = webLock

export function setLockPlatform(p: LockPlatform): void {
  platform = p
  // On a computer the page is the truth: the native side (captures blocked from the first frame) learns it at start,
  // even when what it kept is missing or old. On the phone the native side is the truth.
  if (p.kind === 'desktop') void p.setSettings(lockSettings()).catch(() => {})
}

export function lockPlatform(): LockPlatform {
  return platform
}

let dialogs = 0

/**
 * Runs a dialog of Servos (the credential, saving, sharing): leaving for it does not count as leaving. Counted, so two
 * at once tell the platform and the tracker only when the first opens and the last closes.
 */
export async function withDialog<T>(run: () => Promise<T>): Promise<T> {
  try {
    if (dialogs++ === 0) {
      tracker.see({ kind: 'dialogOpened' })
      platform.dialog(true)
    }
    return await run()
  } finally {
    if (--dialogs === 0) {
      tracker.see({ kind: 'dialogClosed' })
      platform.dialog(false)
    }
  }
}
