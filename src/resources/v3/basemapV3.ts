/**
 * The basemap of the maps (a complement of the common catalog, 6 KB: coasts, lakes and rivers of Natural Earth) on this
 * device. It comes down with the book (`fetchBasemapV3`, called after each install and refresh) and travels in the
 * transfer file (`exportTransfer` carries the complements). `basemapV3` reads it from the store, decoded once.
 */
import { basemapOf, decodeBasemap, decodeRoads, roadsOf, type Basemap, type Roads } from '@bt-synergy/language-pack-v3'
import type { LanguagePackClient } from '@bt-synergy/language-pack-client'
import { complementsV3, packsV3, storedFileV3, subscribeReadersV3 } from './client'

/** The basemap and what the credit needs of its complement. */
export type BasemapHere = { id: string; basemap: Basemap; license?: string }

const hex = (id: Uint8Array): string => Array.from(id, (b) => b.toString(16).padStart(2, '0')).join('')

const AUTO_ROADS_BYTES = 2 * 1024 * 1024

/** Install and refresh fetch both in one pass. A missing complement never fails the book. */
export async function fetchBasemapV3(client: LanguagePackClient, lang: string, signal?: AbortSignal): Promise<void> {
  const kinds = ['basemap']
  try {
    // The client filters by kind alone, so every roads entry must be safe to fetch.
    const roads = (await complementsV3(lang, client)).filter((c) => c.kind === 'roads')
    if (roads.length === 1 && roadsOf(roads) && roads[0].size <= AUTO_ROADS_BYTES) kinds.push('roads')
  } catch {
    /* still ask for the basemap */
  }
  await fetchMapFiles(client, lang, kinds, signal)
}

async function fetchMapFiles(client: LanguagePackClient, lang: string, kinds: string[], signal?: AbortSignal): Promise<void> {
  try {
    await client.fetchComplements(lang, { kinds, ...(signal ? { signal } : {}) })
  } catch {
    /* optional */
  }
}

/** Decoded basemaps by the id of their complement; forgotten with the readers, so a file received is read anew. */
const decoded = new Map<string, Basemap>()
const decodedRoads = new Map<string, Promise<Roads | null>>()

/** Local only. A transfer may already carry roads even beyond the automatic download budget. */
export async function roadsV3(lang: string): Promise<Roads | null> {
  try {
    const client = await packsV3()
    const listed = roadsOf(await complementsV3(lang, client))
    if (!listed) return null
    const id = hex(listed.id)
    let pending = decodedRoads.get(id)
    if (!pending) {
      pending = storedFileV3(client, id)
        .then((bytes) => (bytes ? decodeRoads(bytes) : null))
        .catch(() => null)
      decodedRoads.set(id, pending)
      // A later download can fill a miss without changing the catalog.
      void pending.then((roads) => {
        if (!roads && decodedRoads.get(id) === pending) decodedRoads.delete(id)
      })
    }
    return pending
  } catch {
    return null
  }
}

/**
 * The asks for a missing basemap this run, by language: once each, not at every card, and shared, so a second card
 * that comes while the first ask is on its way waits for it instead of saying the map is not here. A failed ask is
 * forgotten, so the next card tries again.
 */
const asked = new Map<string, Promise<boolean>>()
/** How long an ask may take: a network that says it is online but answers nothing must not keep the card waiting. */
const ASK_MS = 15_000
subscribeReadersV3(resetBasemapV3)

/** For tests: forgets what was asked and decoded. */
export function resetBasemapV3(): void {
  decoded.clear()
  decodedRoads.clear()
  asked.clear()
}

async function readBasemap(lang: string): Promise<BasemapHere | null> {
  const listed = basemapOf(await complementsV3(lang))
  if (!listed) return null
  const id = hex(listed.id)
  let basemap = decoded.get(id)
  if (!basemap) {
    const bytes = await storedFileV3(await packsV3(), id)
    if (!bytes) return null
    basemap = decodeBasemap(bytes)
    decoded.set(id, basemap)
  }
  return { id, basemap, ...(listed.license ? { license: listed.license } : {}) }
}

/**
 * The basemap on this device for a language, or null when it is not here or cannot be read. When it is missing and the
 * device is online, it is asked for once per run (a device that had the book before the map existed gets it so).
 */
export async function basemapV3(lang: string): Promise<BasemapHere | null> {
  try {
    const here = await readBasemap(lang)
    if (here || (typeof navigator !== 'undefined' && navigator.onLine === false)) return here
    let ask = asked.get(lang)
    if (!ask) {
      ask = (async () => {
        const client = await packsV3()
        await fetchMapFiles(client, lang, ['basemap'], AbortSignal.timeout(ASK_MS))
        return (await readBasemap(lang)) !== null
      })()
      asked.set(lang, ask)
      void ask.then((ok) => ok || asked.delete(lang), () => asked.delete(lang))
    }
    return (await ask) ? await readBasemap(lang) : null
  } catch {
    return null
  }
}
