/**
 * The app lock on the phone (design: the lock and no-screenshots): the native side (`android/…/LockPlugin.java`)
 * decides when to lock, covers the WebView and asks for the phone's own credential; this is the page's side of it.
 */

import { registerPlugin } from '@capacitor/core'
import { desktopLock } from './lockDesktop'
import { webLock, type LockPlatform, type LockSettings, type Margin } from './lock'

interface Handle {
  remove(): Promise<void>
}

interface Native {
  available(): Promise<{ available: boolean }>
  ask(o: { reason: string }): Promise<{ passed: boolean }>
  setSettings(o: { on: boolean; margin: Margin; secure: boolean }): Promise<void>
  painted(): Promise<void>
  dialog(o: { open: boolean }): Promise<void>
  state(): Promise<{ locked: boolean; on: boolean; margin: Margin; secure: boolean }>
  addListener(event: string, fn: () => void): Promise<Handle>
}

// Registered once, handed back inside an object: the plugin answers to any method name, `then` too, so a promise that
// resolved to it would take it for another promise and call it.
let kept: { plugin: Native } | undefined
const native = (): { plugin: Native } => (kept ??= { plugin: registerPlugin<Native>('ServosLock') })

export function phoneLock(): LockPlatform {
  return {
    kind: 'phone',
    available: async () => (await native().plugin.available()).available,
    ask: async (reason) => (await native().plugin.ask({ reason })).passed,
    setSettings: async (s: LockSettings) => {
      await native().plugin.setSettings({ on: s.on, margin: s.margin, secure: s.secure })
    },
    onLock(fn) {
      // Capacitor's `addListener` answers with a promise of the handle; the stop must work at once, even before it.
      let stopped = false
      const handle = native().plugin.addListener('bloquear', () => void (stopped || fn()))
      return () => {
        stopped = true
        void handle.then((h) => h.remove()).catch(() => {})
      }
    },
    painted: async () => {
      await native().plugin.painted()
    },
    dialog(open) {
      void native().plugin.dialog({ open }).catch(() => {})
    },
    state: async () => await native().plugin.state(),
  }
}

/** The lock for where Servos runs. */
export function platformFor(kind: 'phone' | 'desktop' | 'web'): LockPlatform {
  return kind === 'phone' ? phoneLock() : kind === 'desktop' ? desktopLock() : webLock
}
