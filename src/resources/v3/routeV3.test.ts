import { describe, expect, it } from 'vitest'
import { fit, project, travelDaysMixed, type PlaceAt } from '@bt-synergy/language-pack-client'
import type { Roads } from '@bt-synergy/language-pack-v3'
import { badgesOf, canAdd, daysText, growBounds, legsOf, nearestStop, roundKm, totalOf } from './routeV3'
import type { Bbox } from './placesV3'

const bbox: Bbox = [800, 2200, 5200, 4300]
const at = (id: string, name: string, lat: number | undefined, lon: number | undefined, sure: 0 | 1 | 2 | 3 = 3, form: PlaceAt['form'] = 1): PlaceAt => ({
  id,
  name,
  ...(lat === undefined ? {} : { lat, lon }),
  sure,
  form,
  verse: 32001003,
})
// Fixed coordinates (the test does not depend on a pack): Joppa and Nineveh, about 880 km apart.
const joppa = at('lug:joppa', 'Jope', 32.05, 34.75, 3, 5)
const nineveh = at('lug:nineveh', 'Nínive', 36.36, 43.15)
const tarshish = at('lug:tarshish', 'Tarsis', 36.7, -6.2, 1) // far west of the basemap
const galilee = at('lug:galilee', 'Galilea', 32.9, 35.5, 3, 2)
const sea = at('lug:sea', 'Mar', 34, 33, 3, 3)
const tyre = at('lug:tyre', 'Tiro', 33.27, 35.2, 3, 5)
const sidon = at('lug:sidon', 'Sidón', 33.56, 35.37, 3, 5)
const tyreNear = at('lug:tyre2', 'Tiro 2', 33.28, 35.21, 3, 1)
const unsure = at('lug:x', 'Equis', 34, 36, 1)
const nowhere = at('lug:none', 'Nada', undefined, undefined, 0)

describe('legsOf and totalOf', () => {
  it('has one leg for each pair and a total that sums km and days', () => {
    const legs = legsOf([joppa, nineveh, joppa], bbox)
    expect(legs).toHaveLength(2)
    expect(legs[0]!.km).toBeGreaterThan(850)
    expect(legs[0]!.km).toBeLessThan(920)
    const total = totalOf(legs)
    expect(total.km).toBeCloseTo(legs[0]!.km! + legs[1]!.km!, 6)
    expect(total.foot!.low).toBe(legs[0]!.days!.foot.low + legs[1]!.days!.foot.low)
    expect(total.foot!.high).toBe(legs[0]!.days!.foot.high + legs[1]!.days!.foot.high)
    expect(total.horse!.high).toBe(legs[0]!.days!.horse.high + legs[1]!.days!.horse.high)
  })

  it('Jope to Nínive: days on foot and on horseback from the speeds and road factors', () => {
    const [leg] = legsOf([joppa, nineveh], bbox)
    const km = leg!.km!
    expect(leg!.days!.foot).toEqual({ low: Math.floor((km * 1.15) / 30), high: Math.ceil((km * 1.4) / 30) })
    expect(leg!.days!.horse).toEqual({ low: Math.floor((km * 1.15) / 56), high: Math.ceil((km * 1.4) / 56) })
    expect(leg!.offMap).toBe(false)
  })

  it('says why there is no time: doubtful, region, water, the same place, no point', () => {
    expect(legsOf([joppa, unsure], bbox)[0]).toMatchObject({ why: 'dudoso', because: unsure })
    expect(legsOf([joppa, tarshish], bbox)[0]).toMatchObject({ why: 'dudoso', because: tarshish })
    expect(legsOf([galilee, joppa], bbox)[0]).toMatchObject({ why: 'region', because: galilee })
    expect(legsOf([joppa, sea], bbox)[0]).toMatchObject({ why: 'agua', because: sea })
    expect(legsOf([tyre, tyreNear], bbox)[0]).toMatchObject({ why: 'cerca' })
    expect(legsOf([joppa, nowhere], bbox)[0]).toMatchObject({ why: 'sinPunto', because: nowhere })
  })

  it('still gives the km of a leg without time, and none without a point', () => {
    expect(legsOf([galilee, joppa], bbox)[0]!.km).toBeGreaterThan(0)
    expect(legsOf([joppa, nowhere], bbox)[0]!.km).toBeUndefined()
  })

  it('gives no days in the total when a leg has none, and counts a «cerca» leg as zero', () => {
    const total = totalOf(legsOf([joppa, nineveh, tarshish], bbox))
    expect(total.foot).toBeUndefined()
    expect(total.missing).toBe(1)
    expect(total.km).toBeGreaterThan(880)
    const close = totalOf(legsOf([tyre, tyreNear, joppa], bbox))
    expect(close.missing).toBe(0)
    const legs = legsOf([tyre, tyreNear, joppa], bbox)
    expect(close.foot).toEqual(legs[1].days!.foot) // the «cerca» leg adds no days, only the Tyre → Joppa one counts
  })

  it('marks a leg with a place outside the basemap, or without a point, as off the map', () => {
    expect(legsOf([joppa, tarshish], bbox)[0]!.offMap).toBe(true)
    expect(legsOf([joppa, nowhere], bbox)[0]!.offMap).toBe(true)
  })

  it('gives the ship only between ports, and never in the total', () => {
    const [leg] = legsOf([tyre, sidon], bbox)
    expect(leg!.days!.ship).toBeDefined()
    expect(legsOf([joppa, nineveh], bbox)[0]!.days!.ship).toBeUndefined()
    expect(totalOf([leg!])).not.toHaveProperty('ship')
  })
})

describe('ancient roads', () => {
  const nodes: Roads['nodes'] = [[3520, 3327], [3540, 3340], [3537, 3356]]
  const roads: Roads = {
    bbox: [...bbox],
    nodes,
    edges: [
      { a: 0, b: 1, km: 32, sure: 3, points: [nodes[0]!, nodes[1]!] },
      { a: 1, b: 2, km: 27, sure: 2, points: [nodes[1]!, nodes[2]!] },
    ],
  }

  it('uses road distances and land times but keeps the straight ship alternative', () => {
    const [leg] = legsOf([tyre, sidon], bbox, roads)
    expect(leg).toMatchObject({
      km: 59,
      road: { onRoad: true, roadSure: 2, roadKm: 59, offKm: 0 },
      days: { foot: { low: 1, high: 3 }, horse: { low: 1, high: 2 } },
    })
    expect(leg!.days!.ship).toEqual(legsOf([tyre, sidon], bbox)[0]!.days!.ship)
    expect(totalOf([leg!])).not.toHaveProperty('ship')
  })

  it('keeps the original leg without roads or a usable path', () => {
    const stops = [tyre, sidon]
    const straight = legsOf(stops, bbox)
    expect(legsOf(stops, bbox, null)).toStrictEqual(straight)
    expect(legsOf(stops, bbox, { ...roads, edges: [] })).toStrictEqual(straight)
    expect(legsOf([tyre, nineveh], bbox, roads)).toStrictEqual(legsOf([tyre, nineveh], bbox))
  })

  it.each([galilee, sea, nowhere, { ...tarshish, sure: 3 as const }])('does not bridge $name and resumes after it', (stop) => {
    const legs = legsOf([tyre, sidon, stop, tyre, sidon], bbox, roads)
    expect(legs.map((leg) => leg.road?.roadKm)).toEqual([59, undefined, undefined, 59])
    expect(legs.slice(1, 3)).toStrictEqual(legsOf([sidon, stop, tyre], bbox))
  })

  it('keeps the road but withholds times for doubtful places', () => {
    const doubtful = { ...tyre, sure: 1 as const }
    const legs = legsOf([doubtful, sidon, tyre], bbox, roads)
    expect(legs[0]).toMatchObject({ km: 59, road: { onRoad: true }, why: 'dudoso', because: doubtful })
    expect(legs[0]!.days).toBeUndefined()
    expect(totalOf(legs)).toEqual({ km: 118, missing: 1 })
  })

  it('rounds a road round trip only once and counts near legs only toward distance', () => {
    const legs = legsOf([tyre, sidon, tyre, tyreNear], bbox, roads)
    expect(totalOf(legs)).toEqual({
      km: 118 + legs[2]!.km!,
      missing: 0,
      foot: { low: 3, high: 5 },
      horse: { low: 2, high: 3 },
    })
  })

  it('combines roads, accesses and straight legs', () => {
    const legs = legsOf([tyre, tyreNear, sidon, nineveh], bbox, roads)
    const [near, land, straight] = legs
    expect(near).toMatchObject({ why: 'cerca', road: { near: true } })
    expect(land!.road!.offKm).toBeGreaterThan(0)
    expect(straight!.road).toBeUndefined()
    const distances = { roadKm: land!.road!.roadKm, offKm: land!.road!.offKm + straight!.km! }
    expect(totalOf(legs)).toEqual({
      km: near!.km! + land!.km! + straight!.km!,
      missing: 0,
      foot: travelDaysMixed(distances, 'foot'),
      horse: travelDaysMixed(distances, 'horse'),
    })
  })
})

describe('roundKm', () => {
  it('goes to 10 above 100 and to 1 below', () => {
    expect(roundKm(884)).toBe(880)
    expect(roundKm(101)).toBe(100)
    expect(roundKm(44.6)).toBe(45)
    expect(roundKm(0.4)).toBe(0)
  })
})

describe('daysText', () => {
  it('has a key for each shape', () => {
    expect(daysText({ low: 0, high: 1 })).toEqual({ key: 'ayudas.recorridoDiasMenos' })
    expect(daysText({ low: 0, high: 0 })).toEqual({ key: 'ayudas.recorridoDiasMenos' })
    expect(daysText({ low: 0, high: 4 })).toEqual({ key: 'ayudas.recorridoDiasHasta', values: { m: 4 } })
    expect(daysText({ low: 1, high: 1 })).toEqual({ key: 'ayudas.recorridoDiasUno' })
    expect(daysText({ low: 5, high: 5 })).toEqual({ key: 'ayudas.recorridoDiasUnos', values: { n: 5 } })
    expect(daysText({ low: 60, high: 80 })).toEqual({ key: 'ayudas.recorridoDiasMuchos' })
    expect(daysText({ low: 33, high: 42 })).toEqual({ key: 'ayudas.recorridoDiasDe', values: { n: 33, m: 42 } })
  })
})

describe('badgesOf and canAdd', () => {
  it('numbers the stops, «1, 3» for a place passed twice', () => {
    expect(badgesOf([joppa, nineveh, joppa])).toEqual(
      new Map([
        ['lug:joppa', '1, 3'],
        ['lug:nineveh', '2'],
      ]),
    )
  })

  it('does not add the last stop again, nor a place without a point; going back is fine', () => {
    expect(canAdd([], joppa)).toBe(true)
    expect(canAdd([joppa], joppa)).toBe(false)
    expect(canAdd([joppa, nineveh], joppa)).toBe(true)
    expect(canAdd([joppa], nowhere)).toBe(false)
  })
})

describe('nearestStop', () => {
  const pts = [joppa, nineveh].map((p) => ({ id: p.id, lat: p.lat!, lon: p.lon! }))
  const frame = fit(pts, 343, 280)
  it('finds the nearest point within 22 px', () => {
    const [x, y] = project(frame, joppa.lat!, joppa.lon!)
    expect(nearestStop(frame, pts, x + 15, y - 10)?.id).toBe('lug:joppa')
  })
  it('finds none beyond the radius', () => {
    const [x, y] = project(frame, joppa.lat!, joppa.lon!)
    expect(nearestStop(frame, pts, x + 40, y)).toBeNull()
    expect(nearestStop(frame, [], 10, 10)).toBeNull()
  })
})

describe('growBounds', () => {
  const bounds = [joppa, tyre].map((p) => ({ lat: p.lat!, lon: p.lon! }))
  const frame = fit(bounds, 343, 280)
  it('keeps the bounds when the frame already shows the stop', () => {
    expect(growBounds(bounds, { lat: 32.6, lon: 35 }, frame)).toBe(bounds)
  })
  it('adds a stop the frame does not show, and never loses a point', () => {
    const grown = growBounds(bounds, { lat: nineveh.lat!, lon: nineveh.lon! }, frame)
    expect(grown).toHaveLength(3)
    expect(grown.slice(0, 2)).toEqual(bounds)
    expect(fit(grown, 343, 280).scale).toBeLessThan(frame.scale)
  })
})
