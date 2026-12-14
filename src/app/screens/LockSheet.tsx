/**
 * «Al abrir Servos» (design: the lock and no-screenshots): where the person turns the app lock and «no screenshots»
 * on and off, and chooses how soon the lock comes back after leaving Servos. Also the rule of when the one-time card on
 * home shows, and the one way the lock is switched (it is asked first, so someone holding an open phone cannot turn it
 * off).
 */

import { useEffect, useState } from 'react'
import { Switch } from '../frame/Actions'
import { lockPlatform, lockSettings, MARGINS, onLockSettings, saveLockSettings, withCredential, type LockPlatform, type LockSettings } from '../frame/lock'
import { Sheet } from '../frame/Sheet'
import { baseText, useT } from '../i18n/i18n'
import type { Privacy } from '../projects/model'

/** The one-time card: only for «Solo el equipo», while the lock is off, never offered before, and not in the browser. */
export function lockCardShows(projectPrivacy: Privacy, s: LockSettings, kind: LockPlatform['kind']): boolean {
  return projectPrivacy === 'equipo' && !s.on && !s.offered && kind !== 'web'
}

let switching = false

/** Whether a `switchLock` is running now (its credential prompt is open). */
export function isSwitching(): boolean {
  return switching
}

/**
 * Turns the lock on or off. Both ask for the device's own credential first, and the setting is kept only if it passes.
 * A device with no lock of its own cannot ask: turning off then keeps without asking, and turning on cannot be done.
 * Gives whether the lock now is as asked.
 */
export async function switchLock(on: boolean, reason = baseText('es', 'bloqueo.motivo') ?? ''): Promise<boolean> {
  // One prompt at a time: a second tap while the first is open does not make another.
  if (switching) return false
  switching = true
  try {
    return await run(on, reason)
  } finally {
    switching = false
  }
}

async function run(on: boolean, reason: string): Promise<boolean> {
  const p = lockPlatform()
  let has = false
  try {
    has = await p.available()
  } catch {
    // Only a confirmed absence lets someone turn the lock off without a credential.
    return false
  }
  if (!has) {
    if (on) return false
    saveLockSettings({ on: false })
    return true
  }
  let passed = false
  try {
    passed = await withCredential(() => p.ask(reason))
  } catch {
    /* not passed */
  }
  if (!passed) return false
  saveLockSettings({ on })
  return true
}

/** The lock settings, kept up to date while the component shows. */
export function useLockSettings(): LockSettings {
  const [s, setS] = useState(lockSettings)
  useEffect(() => onLockSettings(() => setS(lockSettings())), [])
  return s
}

/** Whether the device has a lock of its own: null until it answers. */
export function useDeviceLock(): boolean | null {
  const [has, setHas] = useState<boolean | null>(null)
  useEffect(() => {
    let on = true
    lockPlatform()
      .available()
      .then((v) => on && setHas(v))
      .catch(() => on && setHas(false))
    return () => {
      on = false
    }
  }, [])
  return has
}

export function LockSheet({ onClose }: { onClose(): void }) {
  const t = useT()
  const s = useLockSettings()
  const has = useDeviceLock()
  const [busy, setBusy] = useState(false)
  const web = lockPlatform().kind === 'web'
  return (
    <Sheet title={t('bloqueo.hojaTitulo')} onClose={onClose}>
      {web ? (
        <p className="quiet">{t('bloqueo.web')}</p>
      ) : (
        <>
          {has === false && <p className="quiet">{t('bloqueo.sinPin')}</p>}
          {(has || s.on) && (
            <div className="lock-option">
              <Switch
                label={t('bloqueo.pedir')}
                on={s.on}
                busy={busy}
                onChange={(on) => {
                  if (busy) return
                  setBusy(true)
                  void switchLock(on, t('bloqueo.motivo')).finally(() => setBusy(false))
                }}
              />
              <span className="menu-row-description">{t('bloqueo.pedirAyuda')}</span>
            </div>
          )}
          {s.on && (
            <div className="lock-option">
              <span className="menu-row-label" id="bloqueo-margen">
                {t('bloqueo.margen')}
              </span>
              <div className="choice-row is-three" role="radiogroup" aria-labelledby="bloqueo-margen">
                {MARGINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={s.margin === m}
                    className={s.margin === m ? 'choice is-on' : 'choice'}
                    onClick={() => saveLockSettings({ margin: m })}
                  >
                    {t(`bloqueo.margen.${m}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="lock-option">
            <Switch label={t('bloqueo.sinCapturas')} on={s.secure} onChange={(secure) => saveLockSettings({ secure })} />
            <span className="menu-row-description">{t('bloqueo.sinCapturasAyuda')}</span>
          </div>
        </>
      )}
    </Sheet>
  )
}
