import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import en from '../i18n/en.json'
import es from '../i18n/es.json'
import pt from '../i18n/pt.json'
import { lockSettings, saveLockSettings, setLockPlatform, type LockPlatform, type LockSettings } from '../frame/lock'
import { LockSheet, lockCardShows, switchLock } from './LockSheet'

vi.mock('../i18n/i18n', () => ({
  useT: () => (key: string) => (es as Record<string, string>)[key] ?? key,
  baseText: (_: string, key: string) => (es as Record<string, string>)[key],
}))
vi.mock('../frame/Sheet', () => ({
  Sheet: ({ title, children }: { title: string; children: unknown }) => (
    <div>
      <h2>{title as string}</h2>
      {children as never}
    </div>
  ),
}))

const platform = (over: Partial<LockPlatform> = {}): LockPlatform => ({
  kind: 'phone',
  available: async () => true,
  ask: async () => true,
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

const off: LockSettings = { on: false, margin: 60_000, secure: false, offered: false }

describe('the lock card', () => {
  it('la tarjeta sale solo para Solo el equipo, una vez, fuera de la web', () => {
    expect(lockCardShows('equipo', off, 'phone')).toBe(true)
    expect(lockCardShows('equipo', off, 'desktop')).toBe(true)
    expect(lockCardShows('equipo', off, 'web')).toBe(false)
    expect(lockCardShows('abierto', off, 'phone')).toBe(false)
    expect(lockCardShows('equipo', { ...off, on: true }, 'phone')).toBe(false)
    expect(lockCardShows('equipo', { ...off, offered: true }, 'phone')).toBe(false)
  })
})

describe('switching the lock', () => {
  it('keeps the lock enabled when checking the credential fails', async () => {
    setLockPlatform(platform({ kind: 'desktop', available: async () => { throw new Error('IPC unavailable') } }))
    saveLockSettings({ on: true })
    expect(await switchLock(false)).toBe(false)
    expect(lockSettings().on).toBe(true)
  })

  it('apagar pide la credencial y no cambia si no pasa', async () => {
    const ask = vi.fn(async () => false)
    setLockPlatform(platform({ ask }))
    saveLockSettings({ on: true })
    expect(await switchLock(false)).toBe(false)
    expect(ask).toHaveBeenCalledTimes(1)
    expect(lockSettings().on).toBe(true)
  })

  it('apagar y encender se guardan solo si pasa', async () => {
    expect(await switchLock(true)).toBe(true)
    expect(lockSettings().on).toBe(true)
    expect(await switchLock(false)).toBe(true)
    expect(lockSettings().on).toBe(false)
  })

  it('un segundo toque mientras se pide no abre otro cuadro', async () => {
    let finish: (v: boolean) => void = () => {}
    const ask = vi.fn(() => new Promise<boolean>((r) => (finish = r)))
    setLockPlatform(platform({ ask }))
    const first = switchLock(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(await switchLock(true)).toBe(false)
    finish(true)
    expect(await first).toBe(true)
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('sin bloqueo propio, apagar no pide', async () => {
    const ask = vi.fn(async () => true)
    setLockPlatform(platform({ ask, available: async () => false }))
    saveLockSettings({ on: true })
    expect(await switchLock(false)).toBe(true)
    expect(ask).not.toHaveBeenCalled()
    expect(lockSettings().on).toBe(false)
  })

  it('sin bloqueo propio, encender no se puede', async () => {
    const ask = vi.fn(async () => true)
    setLockPlatform(platform({ ask, available: async () => false }))
    expect(await switchLock(true)).toBe(false)
    expect(ask).not.toHaveBeenCalled()
    expect(lockSettings().on).toBe(false)
  })
})

describe('the sheet', () => {
  it('en la web la hoja solo dice usar la app', () => {
    setLockPlatform(platform({ kind: 'web' }))
    const html = renderToStaticMarkup(<LockSheet onClose={() => {}} />)
    expect(html).toContain('use la app')
    expect(html).not.toContain('role="switch"')
  })

  it('el margen se ve solo con el bloqueo encendido', () => {
    expect(renderToStaticMarkup(<LockSheet onClose={() => {}} />)).not.toContain('1 minuto')
    saveLockSettings({ on: true })
    const html = renderToStaticMarkup(<LockSheet onClose={() => {}} />)
    expect(html).toContain('1 minuto')
    expect(html).toContain('Sin capturas')
  })
})

describe('the new texts', () => {
  it('existen en los tres idiomas, con sus formas de computadora', () => {
    const keys = Object.keys(es).filter((k) => k.startsWith('bloqueo.'))
    expect(keys.length).toBeGreaterThan(20)
    for (const [lang, texts] of Object.entries({ pt, en })) {
      const missing = keys.filter((k) => !(k in texts))
      expect(missing, lang).toEqual([])
    }
  })
})
