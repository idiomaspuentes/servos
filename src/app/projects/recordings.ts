/**
 * Translating aloud (design, section 10): a verse can have, besides its text, recordings of it said in the team's
 * language. Each recording (a «take») keeps who said it, when, and how long it is; none is thrown away (the work is
 * not lost), and the last one is the one that counts unless the person chooses another.
 *
 * The sound itself is kept in IndexedDB (a phone's browser does not keep sound in localStorage); what is said about
 * each take, by verse, in localStorage, as the rest of the prototype's work. A work package («Share») carries every
 * take with its sound; publishing to Door43 uploads the take that counts for each place, as `audio/JON/001/001-003.webm`.
 * Wired, a take is a file of the place in the book's journal.
 */

import { scoped } from './scope'

/**
 * A voice is clear at 32 kbps, in Opus where the browser has it: a quarter of what a browser records by default (about
 * 1 MB a minute), and what is kept, shared and published is that much smaller. A book said aloud whole (Psalms, some
 * eight hours) is about 115 MB instead of 450.
 */
export const VOICE_BITS = 32000

/** How a take is recorded here: Opus at `VOICE_BITS` where the browser has it, else its own kind at that rate. */
export function recorderOptions(supported: (type: string) => boolean = (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)): MediaRecorderOptions {
  const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((type) => supported(type))
  return { audioBitsPerSecond: VOICE_BITS, ...(mimeType ? { mimeType } : {}) }
}

export interface Take {
  id: string
  by: string
  at: string
  /** How long it is, in milliseconds. */
  ms: number
  mime: string
  /** The last verse it says, when it says a passage (a section) begun at its verse; without it, its verse alone. */
  to?: number
}

interface VerseTakes {
  takes: Take[]
  /** The take that counts; the last one, unless another was chosen. */
  chosen: string | null
  /**
   * The takes there were when the one that counts was chosen (or recorded): the choice was made knowing them. What tells,
   * between devices, which choice came after; never the date.
   */
  knew?: string[]
  /**
   * Takes chosen apart on other devices, neither choice knowing the other: they wait for a person to choose which one
   * counts (decided with Abel on 19 October 2026). Choosing a take settles them.
   */
  waiting?: string[]
}

const KEY = 'servos.prototipo.grabacion'
// Each project keeps its own recordings of a book (scope.ts); the sound is kept by its take, apart.
const metaKey = (book: string, chapter: number, verse: number) => `${KEY}.${scoped(book)}.${chapter}.${verse}`
const readMeta = (book: string, chapter: number, verse: number): VerseTakes => {
  try {
    return (JSON.parse(localStorage.getItem(metaKey(book, chapter, verse)) ?? 'null') as VerseTakes | null) ?? { takes: [], chosen: null }
  } catch {
    return { takes: [], chosen: null }
  }
}
const writeMeta = (book: string, chapter: number, verse: number, v: VerseTakes) => {
  try {
    localStorage.setItem(metaKey(book, chapter, verse), JSON.stringify(v))
  } catch {
    /* kept on screen for this visit */
  }
}

export const takesOf = (book: string, chapter: number, verse: number): Take[] => readMeta(book, chapter, verse).takes

/** The take that counts for a verse, if it has any. */
export function chosenTake(book: string, chapter: number, verse: number): Take | null {
  return chosenFrom(readMeta(book, chapter, verse))
}

function chosenFrom(m: VerseTakes): Take | null {
  return m.takes.find((x) => x.id === m.chosen) ?? m.takes[m.takes.length - 1] ?? null
}

/**
 * The settled take for progress: the verse's own, or the nearest passage that reaches it.
 * A pending choice at the start of that recording blocks all its verses, without falling back to an older passage.
 * (A section is seldom longer than 40 verses: no further back is looked.)
 */
export function takeCovering(book: string, chapter: number, verse: number): Take | null {
  for (let v = verse; v >= Math.max(1, verse - 40); v--) {
    const meta = readMeta(book, chapter, v)
    if (!meta.takes.length) continue
    // Two devices may have recorded different lengths from the same starting verse.
    if (meta.waiting?.length && choicesFrom(meta).some((take) => (take.to ?? v) >= verse)) return null
    const take = chosenFrom(meta)
    if (take && (take.to ?? v) >= verse) return take
  }
  return null
}

/** A place of a book with recordings: all its takes, and which counts (null: the last). */
export interface PlaceTakes {
  chapter: number
  verse: number
  takes: Take[]
  chosen: string | null
  knew?: string[]
  waiting?: string[]
}

/** The take that counts in a place's takes. */
const countingOf = (m: Pick<VerseTakes, 'takes' | 'chosen'>) => m.chosen ?? m.takes[m.takes.length - 1]?.id ?? null

/**
 * The takes to choose from when another device chose another one apart: the one that counts here first, then each
 * waiting. Empty when there is nothing to choose.
 */
export function takesToChoose(book: string, chapter: number, verse: number): Take[] {
  return choicesFrom(readMeta(book, chapter, verse))
}

function choicesFrom(m: VerseTakes): Take[] {
  const ids = [countingOf(m), ...(m.waiting ?? [])].filter((id, i, all): id is string => Boolean(id) && all.indexOf(id) === i)
  const takes = ids.map((id) => m.takes.find((x) => x.id === id)).filter((x): x is Take => Boolean(x))
  return takes.length > 1 ? takes : []
}

/** Every place of a book that has recordings, in order. */
export function recordedPlaces(book: string): PlaceTakes[] {
  const prefix = `${KEY}.${scoped(book)}.`
  const out: PlaceTakes[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k?.startsWith(prefix)) continue
      const [chapter, verse] = k.slice(prefix.length).split('.').map(Number)
      const m = readMeta(book, chapter, verse)
      if (m.takes.length) out.push({ chapter, verse, ...m })
    }
  } catch {
    /* nothing to read */
  }
  return out.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse)
}

/**
 * Gathers takes received for a place (another phone's): those not here come in, none is lost. Which counts follows the
 * choices: where there was none here, the one that counted there; a choice made knowing the other one comes after it;
 * two made apart leave the one here counting and the other waiting for a person to choose. Gives back the takes that
 * came in.
 */
export function gatherTakes(
  book: string,
  chapter: number,
  verse: number,
  received: { takes: Take[]; chosen: string | null; knew?: string[]; waiting?: string[] }
): Take[] {
  const m = readMeta(book, chapter, verse)
  const fresh = received.takes.filter((x) => !m.takes.some((y) => y.id === x.id))
  const takes = [...m.takes, ...fresh]
  const has = (id: string | null) => Boolean(id) && takes.some((x) => x.id === id)
  const here = m.takes.length ? countingOf(m) : null
  const there = has(countingOf(received)) ? countingOf(received) : null
  let next: VerseTakes
  if (!here || !there || here === there) {
    const counting = here ?? there
    const knew = here ? m.knew : received.knew
    const waiting = [...new Set([...(m.waiting ?? []), ...(received.waiting ?? [])])].filter((id) => id !== counting && has(id) && !(knew ?? []).includes(id))
    next = { takes, chosen: counting, ...(knew ? { knew } : {}), ...(waiting.length ? { waiting } : {}) }
  } else {
    const thereKnew = Boolean(received.knew?.includes(here))
    const hereKnew = Boolean(m.knew?.includes(there))
    const theirs = thereKnew && !hereKnew
    const counting = theirs ? there : here
    const knew = theirs ? received.knew : m.knew
    const apart = thereKnew === hereKnew ? [there] : []
    const waiting = [...new Set([...(m.waiting ?? []), ...(received.waiting ?? []), ...apart])].filter(
      (id) => id !== counting && has(id) && (apart.includes(id) || !(knew ?? []).includes(id))
    )
    next = { takes, chosen: counting, ...(knew ? { knew } : {}), ...(waiting.length ? { waiting } : {}) }
  }
  if (JSON.stringify(next) !== JSON.stringify({ ...m, takes: m.takes })) writeMeta(book, chapter, verse, next)
  return fresh
}

/** Where a take goes in the repository: by book, chapter and verse (or the passage it says), with its sound's ending. */
export function audioFileOf(book: string, chapter: number, verse: number, take: Take): string {
  const n = (x: number) => String(x).padStart(3, '0')
  const m = take.mime.toLowerCase()
  const ending = m.includes('webm') ? 'webm' : m.includes('ogg') ? 'ogg' : /mp4|aac|m4a/.test(m) ? 'm4a' : m.includes('mpeg') ? 'mp3' : m.includes('wav') ? 'wav' : 'audio'
  const to = take.to && take.to !== verse ? `-${n(take.to)}` : ''
  return `audio/${book.toUpperCase()}/${n(chapter)}/${n(verse)}${to}.${ending}`
}

/** Chooses the take that counts, knowing every take there is: any chosen apart elsewhere is settled. */
export function chooseTake(book: string, chapter: number, verse: number, id: string) {
  const m = readMeta(book, chapter, verse)
  if (m.takes.some((x) => x.id === id)) writeMeta(book, chapter, verse, { takes: m.takes, chosen: id, knew: m.takes.map((x) => x.id) })
}

/** Notes a new take of a verse: it becomes the one that counts. Its sound is kept apart (`keepSound`). */
export function addTake(book: string, chapter: number, verse: number, take: Omit<Take, 'id'>, id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`): Take {
  const m = readMeta(book, chapter, verse)
  const made = { ...take, id }
  // Recorded knowing the takes there were: it comes after them, and settles any waiting to be chosen.
  const takes = [...m.takes, made]
  writeMeta(book, chapter, verse, { takes, chosen: id, knew: takes.map((x) => x.id) })
  return made
}

// The sound, in IndexedDB.
const DB = 'servos-grabaciones'
const STORE = 'sonido'
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function keepSound(id: string, blob: Blob): Promise<void> {
  const d = await db()
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(blob, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function soundOf(id: string): Promise<Blob | null> {
  const d = await db()
  return new Promise((resolve) => {
    const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(id)
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

/**
 * The takes named by the recordings kept for the books `of` says yes to (a book as its work is kept, `jon~project`):
 * whose sounds go with a project deleted from the device.
 */
export function takeIdsWhere(of: (book: string) => boolean): Set<string> {
  const ids = new Set<string>()
  let keys: string[] = []
  try {
    keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((k) => k.startsWith(`${KEY}.`))
  } catch {
    return ids
  }
  for (const k of keys) {
    if (!of(k.slice(KEY.length + 1).split('.')[0] ?? '')) continue
    try {
      for (const take of (JSON.parse(localStorage.getItem(k) ?? 'null') as VerseTakes | null)?.takes ?? []) ids.add(take.id)
    } catch {
      /* not a take's record */
    }
  }
  return ids
}

/** Forgets takes' sounds from this device. */
export async function forgetSounds(ids: Iterable<string>): Promise<void> {
  const list = [...ids]
  if (!list.length) return
  const d = await db()
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite')
    for (const id of list) tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/** A take's sound as base64, to travel in a package or to Door43; null if it is not on this phone. */
export async function soundBase64(id: string): Promise<string | null> {
  const blob = await soundOf(id).catch(() => null)
  if (!blob) return null
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

/** A sound received as base64, as the blob kept. */
export function blobOf(base64: string, mime: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** «0:07»: how long a take is, as a clock says it. */
export const clock = (ms: number) => {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
