/**
 * The app lock on a computer (design: the lock and no-screenshots): Windows Hello asks for the person's own sign-in,
 * Windows locking says when to lock, and `secure` keeps the window out of captures. The native side is
 * `src-tauri/src/lock.rs`; this is the page's side of it.
 */

import type { LockPlatform, LockSettings } from './lock'

/** The program's word that Windows locked (`src-tauri/src/lock.rs`). */
const LOCKED = 'servos-bloquear'

export function desktopLock(): LockPlatform {
  return {
    kind: 'desktop',
    available: async () => {
      const { invoke } = await import('@tauri-apps/api/core')
      return invoke<boolean>('lock_available')
    },
    ask: async (reason) => {
      const { invoke } = await import('@tauri-apps/api/core')
      return invoke<boolean>('lock_ask', { reason })
    },
    setSettings: async (s: LockSettings) => {
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('lock_secure', { on: s.secure })
    },
    onLock(fn) {
      // `listen` answers with a promise of how to stop; the stop must work at once, even before it.
      let stopped = false
      const handle = import('@tauri-apps/api/event').then(({ listen }) => listen(LOCKED, () => void (stopped || fn())))
      handle.catch(() => {})
      return () => {
        stopped = true
        void handle.then((unlisten) => unlisten()).catch(() => {})
      }
    },
    // The page tracks its own dialogs, and there is no native cover on a computer.
    painted: async () => {},
    dialog: () => {},
    state: async () => null,
  }
}
