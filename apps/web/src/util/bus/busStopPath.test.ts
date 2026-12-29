import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { expect, it, vi } from 'vitest'
import busStopPath from '@/pages/api/busStopPath'
import busStopNext from '@/pages/api/busStopNext'
import busStopTmapMatch from '@/pages/api/busStopTmapMatch'
import busStopNearbyPlace from '@/pages/api/busStopNearbyPlace'
import { fetchNearbyTagoPlaces, getTagoItems } from './tago'

vi.mock('./tago', { spy: true })

it('uses the nearest TAGO stop when only coordinates are supplied', async () => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  const tagoStop = { cityCode: '23', nodeid: 'ICB322000742' }
  vi.mocked(fetchNearbyTagoPlaces).mockResolvedValueOnce([{
    id: 'tago', name: '삼성서초역삼세무서', radius: '0.029', tagoStop,
    pkey: '', navSeq: '', collectionType: '', telNo: '', newAddressList: { newAddress: [] },
  }])
  vi.mocked(getTagoItems)
    .mockResolvedValueOnce([{ routeid: 'test-route', routeno: 'M6439' }])
    .mockResolvedValueOnce([
      { nodeid: tagoStop.nodeid, nodeord: 1, gpslati: 37.4983, gpslong: 127.0301 },
      { nodeid: 'ICB322000185', nodeord: 2, gpslati: 37.499, gpslong: 127.034 },
    ])
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopNext(
      { method: 'POST', headers: {}, body: { start: { x: 127.0300738, y: 37.49851858 } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(fetchNearbyTagoPlaces).toHaveBeenCalledWith('test-tago', {
      gpsLati: '37.49851858', gpsLong: '127.0300738',
    }, 18, 1, expect.any(AbortSignal))
    expect(getTagoItems).toHaveBeenCalledWith(
      expect.stringContaining('getSttnThrghRouteList'), 'test-tago',
      expect.objectContaining({ nodeid: tagoStop.nodeid }), expect.any(AbortSignal),
    )
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ to: [127.034, 37.499] }))
  } finally {
    vi.unstubAllEnvs()
  }
})

it('returns 504 when the next-stop lookup exceeds its three-second deadline', async () => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  const controller = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal)
  vi.mocked(fetchNearbyTagoPlaces).mockImplementationOnce(async (...args) => {
    expect(args[4]).toBe(controller.signal)
    controller.abort()
    controller.signal.throwIfAborted()
    return []
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopNext(
      { method: 'POST', headers: {}, body: { start: { x: 127, y: 37 } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(timeout).toHaveBeenCalledWith(3000)
    expect(status).toHaveBeenCalledWith(504)
    expect(json).toHaveBeenCalledWith({ error: 'Next bus stop lookup timed out' })
  } finally {
    timeout.mockRestore()
    vi.unstubAllEnvs()
  }
})

it.each([
  ['GGB214000494', 'GGB214000493', '복창육교', 37.06835, 37.07285],
  ['GGB214000479', 'GGB214000478', '서정지하차도', 37.0677333, 37.0659833],
  ['GGB214000618', 'GGB214002438', '장당제일풍경채.PMC박병원', 37.0432833, 37.04795],
])('reads the next stop for %s from the live API contract', async (nodeid, nextNodeId, nextName, startY, endY) => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  vi.mocked(getTagoItems)
    .mockResolvedValueOnce([{ routeid: 'GGB214000001', routeno: '1502' }])
    .mockResolvedValueOnce([
      { nodeid: nextNodeId, nodeord: 3, gpslati: endY, gpslong: 127.0551, nodenm: nextName },
      { nodeid: 'pass-through', nodeord: 2, nodenm: '중간(미정차)' },
      { nodeid, nodeord: 1, gpslati: startY, gpslong: 127.0546 },
    ])
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopNext(
      { method: 'POST', headers: {}, body: { stop: { cityCode: '31070', nodeid } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      routeId: 'GGB214000001', routeNumber: '1502', nextName, nextNodeId,
      from: [127.0546, startY], to: [127.0551, endY],
    }))
  } finally {
    vi.unstubAllEnvs()
  }
})

it('uses the supplied stop coordinates and returns only the first four road points', async () => {
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  const search = vi.spyOn(axios, 'get')
  const coordinates = [[127, 37], [127, 37], [127, 37.0001], [127, 37.0002], [127, 37.0003], [127, 37.0004]]
  const road = vi.spyOn(axios, 'post').mockResolvedValueOnce({ data: { result: { code: 11 } } }).mockResolvedValueOnce({
    data: { features: [{ geometry: { type: 'LineString', coordinates } }] },
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopPath(
      { method: 'POST', headers: {}, body: { start: { x: 127, y: 37 }, end: { x: 127, y: 37.005 } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(search).not.toHaveBeenCalled()
    expect(road.mock.calls[1][1]).toMatchObject({ startX: 127, startY: 37, endX: 127, endY: 37.005 })
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith({ path: [coordinates[0], coordinates[2], coordinates[3], coordinates[4]] })
  } finally {
    road.mockRestore()
    search.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('takes the first four bus shape points from a route boarding near the selected stop', async () => {
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  vi.stubEnv('TMAP_TRANSIT_APP_KEY', 'test-transit')
  const post = vi.spyOn(axios, 'post').mockResolvedValue({
    data: { metaData: { plan: { itineraries: [
      { legs: [{ mode: 'BUS', start: { lon: 127.01, lat: 37 } }] },
      { legs: [
        { mode: 'WALK' },
        { mode: 'BUS', start: { lon: 127, lat: 37 }, passShape: {
          linestring: '127,37 127,37 127,37.0001 127,37.0002 127,37.0003 127,37.0004',
        } },
      ] },
    ] } } },
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopPath(
      { method: 'POST', headers: {}, body: { start: { x: 127, y: 37 }, end: { x: 127, y: 37.005 } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(post).toHaveBeenCalledExactlyOnceWith(
      'https://apis.openapi.sk.com/transit/routes',
      expect.objectContaining({ startX: '127', startY: '37', endY: '37.005' }),
      expect.objectContaining({ headers: expect.objectContaining({ appKey: 'test-transit' }) }),
    )
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith({
      source: 'transit', path: [[127, 37], [127, 37.0001], [127, 37.0002], [127, 37.0003]],
    })
  } finally {
    post.mockRestore()
    vi.unstubAllEnvs()
  }
})

it.each([true, false])('looks up a nearby TMAP stop with the same name (%s)', async found => {
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  const search = vi.spyOn(axios, 'get').mockResolvedValue({
    data: { searchPoiInfo: { pois: { poi: [
      { name: '다음 정류장', noorLat: '37.005', noorLon: '127' },
      ...(found ? [{ name: '다음 정류장[버스정류장]', noorLat: '37.00505', noorLon: '127', frontLat: '37.0051', frontLon: '127' }] : []),
    ] } } },
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json, end: vi.fn() })
  try {
    await busStopTmapMatch(
      { method: 'GET', headers: {}, query: { x: '127', y: '37.005', name: '다음 정류장' } } as unknown as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(search.mock.calls[0][1]?.params).toMatchObject({
      searchKeyword: '다음 정류장', centerLon: 127, centerLat: 37.005,
    })
    expect(status).toHaveBeenCalledWith(found ? 200 : 404)
    if (found) expect(json).toHaveBeenCalledWith({ destination: [127, 37.0051] })
  } finally {
    search.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('returns the first TMAP place from the coordinate-only nearest search', async () => {
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  const search = vi.spyOn(axios, 'get').mockResolvedValue({
    data: { searchPoiInfo: { pois: { poi: [
      { name: '편의점', frontLat: '37.0052', frontLon: '127.0001' },
      { name: '다른 카페', noorLat: '37.005', noorLon: '127' },
    ] } } },
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopNearbyPlace(
      { method: 'GET', headers: {}, query: { x: '127', y: '37.005' } } as unknown as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(search.mock.calls[0][1]?.params).toMatchObject({
      centerLon: 127, centerLat: 37.005, sort: 'distance', count: 1,
      categories: '편의점;카페;식당;병원',
    })
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith({ destination: [127.0001, 37.0052], name: '편의점' })
  } finally {
    search.mockRestore()
    vi.unstubAllEnvs()
  }
})
