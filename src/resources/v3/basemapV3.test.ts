import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { memoryStore, type BlobStore } from '@bt-synergy/language-pack-client'
import { basemapV3, fetchBasemapV3, resetBasemapV3, roadsV3 } from './basemapV3'
import { forgetReadersV3, packsV3, resetPacksV3 } from './client'
import { exportBookV3, importTransferV3 } from './filesV3'
import { installV3, refreshV3 } from './onlineV3'
import { buildSample, fakeFetch, TEST_BASEMAP, TEST_ROADS, type Sample } from './testing/sample'

afterEach(() => {
  resetPacksV3()
  resetBasemapV3()
})

const offline = (async () => {
  throw new Error('no network in this test')
}) as unknown as typeof fetch

/** The app's client over a store and a (fake) server. */
const device = (sample: Sample, store: BlobStore, net: typeof fetch) =>
  packsV3({ store, fetch: net, trustedKeys: { [sample.keyId]: sample.publicKey }, index: null })

const noProgress = { signal: new AbortController().signal, planned: 0, onProgress: () => {} }

describe('the basemap on the device', () => {
  it('comes down with an install and is read from the store', async () => {
    const sample = await buildSample(1, { basemap: true })
    const client = await device(sample, memoryStore(), fakeFetch(sample))
    await client.refresh('es-419')
    expect(await basemapV3('es-419')).toBeNull() // not asked for yet; the first read asks once, below
    resetBasemapV3()
    const done = await installV3(client, 'es-419', { books: ['tit'] }, noProgress)
    expect(done.outcome).toEqual({ kind: 'listo' })
    const here = await basemapV3('es-419')
    expect(here?.basemap).toEqual(TEST_BASEMAP)
    expect(here?.id).toHaveLength(64)
    // decoded once: the same object comes back
    expect((await basemapV3('es-419'))?.basemap).toBe(here?.basemap)
  }, 60_000)

  it('a book installed before the map existed gets it at the first read, once', async () => {
    const sample = await buildSample(1, { basemap: true })
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await client.refresh('es-419')
    await client.install('es-419', { books: ['tit'] }) // the library alone: no basemap
    expect((await basemapV3('es-419'))?.basemap).toEqual(TEST_BASEMAP)
    expect(net.urls.filter((u) => u.includes('/complement/'))).toHaveLength(1)
  }, 60_000)

  it('two cards at once share the ask: neither says the map is missing while it is on its way', async () => {
    const sample = await buildSample(1, { basemap: true })
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await client.refresh('es-419')
    await client.install('es-419', { books: ['tit'] })
    const [a, b] = await Promise.all([basemapV3('es-419'), basemapV3('es-419')])
    expect(a?.basemap).toEqual(TEST_BASEMAP)
    expect(b?.basemap).toEqual(TEST_BASEMAP)
    expect(net.urls.filter((u) => u.includes('/complement/'))).toHaveLength(1)
  }, 60_000)

  it('is null when the catalogs list none, and asks the server for nothing', async () => {
    const sample = await buildSample()
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await client.refresh('es-419')
    await client.install('es-419', { books: ['tit'] })
    expect(await basemapV3('es-419')).toBeNull()
    expect(await basemapV3('es-419')).toBeNull()
    expect(net.urls.filter((u) => u.includes('/complement/'))).toHaveLength(0)
  }, 60_000)

  it('never fails: a server without it is only missing', async () => {
    const sample = await buildSample(1, { basemap: true })
    const client = await device(sample, memoryStore(), fakeFetch(sample))
    await client.refresh('es-419')
    await expect(fetchBasemapV3(client, 'es-419')).resolves.toBeUndefined()
    await expect(fetchBasemapV3({} as never, 'es-419')).resolves.toBeUndefined()
  }, 60_000)

  it('travels with roads in a book passed as a file', async () => {
    const sample = await buildSample(1, { basemap: true, roads: true })
    const from = await device(sample, memoryStore(), fakeFetch(sample))
    await from.refresh('es-419')
    await from.install('es-419', { books: ['tit'] })
    await fetchBasemapV3(from, 'es-419')
    const file = await exportBookV3('es-419', 'tit', { client: async () => from })

    resetPacksV3()
    resetBasemapV3()
    const to = await device(sample, memoryStore(), offline) // no network: only the file
    const outcome = await importTransferV3(file, { client: async () => to })
    expect(outcome).toMatchObject({ state: 'added', books: ['tit'] })
    expect(await roadsV3('es-419')).toEqual(TEST_ROADS)
    expect((await basemapV3('es-419'))?.basemap).toEqual(TEST_BASEMAP)
  }, 60_000)

  it('a book passed without the map on the sender leaves the receiver without it', async () => {
    const sample = await buildSample(1, { basemap: true })
    const from = await device(sample, memoryStore(), fakeFetch(sample))
    await from.refresh('es-419')
    await from.install('es-419', { books: ['tit'] }) // never asked for the basemap
    const file = await exportBookV3('es-419', 'tit', { client: async () => from })

    resetPacksV3()
    resetBasemapV3()
    const to = await device(sample, memoryStore(), offline)
    await importTransferV3(file, { client: async () => to })
    expect(await basemapV3('es-419')).toBeNull()
  }, 60_000)
})

describe('optional roads', () => {
  const lang = 'es-419'
  const want = { books: ['tit'] }
  const maps = { basemap: true, roads: true }

  it('downloads each file once across install and refresh, sharing local reads until invalidation', async () => {
    const sample = await buildSample(1, maps)
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await refreshV3(client, lang)
    expect((await installV3(client, lang, want, noProgress)).outcome.kind).toBe('listo')
    const [a, b] = await Promise.all([roadsV3(lang), roadsV3(lang)])
    expect(a).toEqual(TEST_ROADS)
    expect(b).toBe(a)
    forgetReadersV3()
    const reread = await roadsV3(lang)
    expect(reread).toEqual(TEST_ROADS)
    expect(reread).not.toBe(a)
    await refreshV3(client, lang)
    expect(net.urls.filter((u) => u.includes('/complement/'))).toHaveLength(2)
  }, 60_000)

  it('never asks on read, and refresh fills a local miss on an older installation', async () => {
    const sample = await buildSample(1, maps)
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await client.refresh(lang)
    await client.install(lang, want)
    const before = net.urls.length
    expect(await roadsV3(lang)).toBeNull()
    expect(net.urls).toHaveLength(before)
    expect(await refreshV3(client, lang)).toEqual({ kind: 'listo' })
    expect(await roadsV3(lang)).toEqual(TEST_ROADS)
  }, 60_000)

  it.each([
    { roads: false },
    { roads: true, roadsVersion: '2' },
    { roads: true, roadsSize: 2 * 1024 * 1024 + 1 },
  ])('keeps only the basemap with %o', async (options) => {
    const sample = await buildSample(1, { basemap: true, ...options })
    const net = fakeFetch(sample)
    const client = await device(sample, memoryStore(), net)
    await client.refresh(lang)
    await installV3(client, lang, want, noProgress)
    expect(await roadsV3(lang)).toBeNull()
    expect((await basemapV3(lang))?.basemap).toEqual(TEST_BASEMAP)
    expect(net.urls.filter((u) => u.includes('/complement/'))).toHaveLength(1)
  }, 60_000)

  it('keeps the book and map when roads are missing on the server or unreadable locally', async () => {
    // A catalog advertising exactly the limit still triggers a request.
    const sample = await buildSample(1, { ...maps, roadsSize: 2 * 1024 * 1024 })
    const [map, roads] = [...sample.complements.keys()]
    const net = fakeFetch({ ...sample, complements: new Map([[map, sample.complements.get(map)!]]) })
    const store = memoryStore()
    const client = await device(sample, store, net)
    await client.refresh(lang)
    expect((await installV3(client, lang, want, noProgress)).outcome.kind).toBe('listo')
    expect(await roadsV3(lang)).toBeNull()
    expect(net.urls.filter((u) => u.endsWith(roads))).toHaveLength(1)
    await store.put(roads, new Uint8Array([1, 2, 3]))
    expect(await roadsV3(lang)).toBeNull()
    expect((await basemapV3(lang))?.basemap).toEqual(TEST_BASEMAP)
  }, 60_000)
})
