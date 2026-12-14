import { createPortal } from 'react-dom'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../i18n/i18n'
import { holdArrivals } from './arriving'
import { BrandMark } from './BrandMark'
import {
  adoptLockSettings,
  leaving,
  lockPlatform,
  lockSettings,
  locksOn,
  onLockSettings,
  withCredential,
  type LockEvent,
} from './lock'

/**
 * The lock screen that covers the whole app (design: the lock and no-screenshots). On the phone the native side
 * decides when to lock and the page only draws the cover; on the computer the page decides, with `locksOn`.
 */

/** Whether the lock is up now; kept in sync with the gate, for what lives outside React (the phone's back button). */
let current = false
const gates = new Set<(locked: boolean) => void>()
/** Whether the device has a lock of its own, false until `available()` answers; without one, locking would only shut the person out. */
let deviceHasLock = false

/** For tests: sets whether the device has a lock of its own and puts the lock down. */
export function resetLockGateForTests(has = false): void {
  deviceHasLock = has
  setCurrent(false)
}

export function isLocked(): boolean {
  return current
}

/** Sets the module's state, and keeps what arrives held while locked: synchronously, before any child's effect. */
function setCurrent(locked: boolean): void {
  current = locked
  holdArrivals(locked)
}

/** On the phone the native side tells whether it starts locked (`state()`), so the page does not guess. */
export function lockedAtStart(): boolean {
  return lockPlatform().kind !== 'phone' && lockSettings().on
}

/** Whether the device has a lock of its own, as the gate knows it (false until `available()` answers). */
export function deviceHasOwnLock(): boolean {
  return deviceHasLock
}

/** Locks now (the lock settings' «close Servos now»). */
export function lockNow(): void {
  if (!deviceHasLock || lockPlatform().kind === 'web') return
  if (!gates.size) setCurrent(true)
  else gates.forEach((apply) => apply(true))
}

/** The view: the mark and a button to open, nothing else (what is behind is not named). */
export function LockView({ onOpen }: { onOpen(): void }) {
  const t = useT()
  return (
    <div className="lock-view" role="dialog" aria-modal="true" aria-label={t('bloqueo.abrir')}>
      <BrandMark />
      <button type="button" className="button-primary lock-open" autoFocus onClick={onOpen}>
        {t('bloqueo.abrir')}
      </button>
    </div>
  )
}

/** Two painted frames: the lock view is really on the screen. */
function afterPaint(run: () => void): () => void {
  if (typeof requestAnimationFrame !== 'function') {
    run()
    return () => {}
  }
  let second = 0
  const first = requestAnimationFrame(() => {
    second = requestAnimationFrame(run)
  })
  return () => {
    cancelAnimationFrame(first)
    if (second) cancelAnimationFrame(second)
  }
}

/** React 18 has no `inert` prop: an empty attribute is what the browser reads. */
const INERT = { inert: '' } as Record<string, string>

/** The view in its own place on the body (above sheets, which sit there too); inline where there is no page. */
function placed(view: ReactNode): ReactNode {
  return typeof document === 'undefined' ? view : createPortal(view, document.body)
}

/** Recheck on every desktop retry: Hello may have been removed since the cover went up. */
export async function verifyOpening(reason: string, remember: (has: boolean) => void): Promise<boolean> {
  const p = lockPlatform()
  if (p.kind === 'desktop') {
    const has = await p.available()
    remember(has)
    if (!has) return true
  }
  return withCredential(() => p.ask(reason))
}

export function LockGate({ children }: { children: ReactNode }) {
  const t = useT()
  const [locked, setLocked] = useState(() => {
    const start = lockedAtStart()
    setCurrent(start)
    return start
  })
  const hasLock = useRef(true)
  const lastUse = useRef(Date.now())
  const asked = useRef(false)
  const pending = useRef(false)

  const apply = useCallback((value: boolean) => {
    setCurrent(value)
    setLocked(value)
  }, [])

  const open = useCallback(async () => {
    // One prompt at a time: a tap on «Abrir» while the first one is open does not make a second.
    if (pending.current) return
    pending.current = true
    let ok = false
    try {
      ok = await verifyOpening(t('bloqueo.motivo'), (has) => {
        hasLock.current = deviceHasLock = has
      })
    } catch {
      /* the lock view stays with «Abrir» */
    } finally {
      pending.current = false
    }
    if (ok) {
      lastUse.current = Date.now()
      apply(false)
    }
  }, [apply, t])

  useEffect(() => {
    gates.add(apply)
    let on = lockSettings().on
    const stop = onLockSettings(() => {
      const next = lockSettings().on
      // A successful activation also covers credentials configured since startup.
      if (next && !on && lockPlatform().kind === 'desktop') hasLock.current = deviceHasLock = true
      on = next
    })
    return () => {
      stop()
      gates.delete(apply)
    }
  }, [apply])

  // The lock view is on the screen: the phone's native cover may go. (Desktop and web: a no-op.)
  useEffect(() => {
    if (!locked) return
    return afterPaint(() => void lockPlatform().painted().catch(() => {}))
  }, [locked])

  // At the start: the phone's native side says whether it is locked; the others find out if the device has a lock.
  useEffect(() => {
    const p = lockPlatform()
    let alive = true
    const askOnce = () => {
      if (asked.current) return
      asked.current = true
      void open()
    }
    if (p.kind === 'phone') {
      // A phone can lose its own PIN after the lock was turned on: «close now» waits for the answer.
      void p
        .available()
        .then((has) => void (alive && (hasLock.current = deviceHasLock = has)))
        .catch(() => {})
      void p
        .state()
        .then((s) => {
          if (!alive || !s) return
          adoptLockSettings({ on: s.on, margin: s.margin, secure: s.secure })
          if (s.locked) {
            apply(true)
            askOnce()
          }
        })
        .catch(() => {})
    } else if (current && p.kind === 'desktop') {
      askOnce()
    } else {
      if (current) apply(false)
      void p
        .available()
        .then((has) => void (alive && (hasLock.current = deviceHasLock = has)))
        .catch(() => {})
    }
    return () => {
      alive = false
    }
    // Once, at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sheets are portals on the body, outside the app's container: while locked, everything else on the body is inert
  // and hidden to readers too, also what is added after locking. Only what this sets is restored.
  useEffect(() => {
    if (!locked) return
    const set = new Map<Element, { inert: boolean; hidden: boolean }>()
    const hide = (el: Element) => {
      if (el.classList.contains('lock-view') || set.has(el)) return
      const inert = !el.hasAttribute('inert')
      const hidden = !el.hasAttribute('aria-hidden')
      if (inert) el.setAttribute('inert', '')
      if (hidden) el.setAttribute('aria-hidden', 'true')
      if (inert || hidden) set.set(el, { inert, hidden })
    }
    Array.from(document.body.children).forEach(hide)
    const watch = new MutationObserver((changes) => {
      for (const c of changes) c.addedNodes.forEach((n) => n instanceof Element && hide(n))
    })
    watch.observe(document.body, { childList: true })
    return () => {
      watch.disconnect()
      set.forEach(({ inert, hidden }, el) => {
        if (inert) el.removeAttribute('inert')
        if (hidden) el.removeAttribute('aria-hidden')
      })
    }
  }, [locked])

  useEffect(() => {
    const p = lockPlatform()
    const lockIf = (e: LockEvent): boolean => {
      const lock = locksOn(e, lockSettings(), hasLock.current, leaving.leftAt(), leaving.dialogLeft())
      leaving.see(e)
      if (lock) apply(true)
      return lock
    }
    const stops: Array<() => void> = []

    if (p.kind === 'phone') {
      // The native side decided: its events lock without asking `locksOn`.
      // Already locked: the native side put up a new cover, which still has to come down onto the lock view.
      stops.push(p.onLock(() => (current ? void afterPaint(() => void p.painted().catch(() => {})) : apply(true))))
      // A lost «lock» event must not leave the native cover stuck: ask again on coming back into view.
      const onVisible = () => {
        if (document.visibilityState !== 'visible') return
        void p
          .state()
          .then((s) => {
            if (!s) return
            adoptLockSettings({ on: s.on, margin: s.margin, secure: s.secure })
            if (!s.locked) return
            if (current) afterPaint(() => void p.painted().catch(() => {}))
            else apply(true)
          })
          .catch(() => {})
      }
      document.addEventListener('visibilitychange', onVisible)
      stops.push(() => document.removeEventListener('visibilitychange', onVisible))
    } else {
      stops.push(p.onLock(() => void lockIf({ kind: 'sessionLocked' })))
      if (p.kind === 'desktop') {
        // Leaving is whichever comes first of blur or hidden; coming back, of focus or visible.
        let away = false
        const left = () => {
          if (away) return
          away = true
          lockIf({ kind: 'left', at: Date.now() })
        }
        const back = () => {
          if (!away) return
          away = false
          lastUse.current = Date.now()
          lockIf({ kind: 'back', at: Date.now() })
        }
        const onVisibility = () => (document.visibilityState === 'hidden' ? left() : back())
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('blur', left)
        window.addEventListener('focus', back)
        const used = () => void (lastUse.current = Date.now())
        const usage = ['keydown', 'pointerdown', 'pointermove', 'touchstart', 'wheel'] as const
        usage.forEach((n) => window.addEventListener(n, used, { passive: true }))
        const clock = setInterval(() => {
          if (!current) lockIf({ kind: 'idle', since: lastUse.current, now: Date.now() })
        }, 15_000)
        stops.push(() => {
          document.removeEventListener('visibilitychange', onVisibility)
          window.removeEventListener('blur', left)
          window.removeEventListener('focus', back)
          usage.forEach((n) => window.removeEventListener(n, used))
          clearInterval(clock)
        })
      }
    }
    return () => stops.forEach((stop) => stop())
  }, [apply])

  return (
    <>
      <div className="lock-content" aria-hidden={locked ? 'true' : undefined} {...(locked ? INERT : {})}>
        {children}
      </div>
      {locked && placed(<LockView onOpen={() => void open()} />)}
    </>
  )
}
