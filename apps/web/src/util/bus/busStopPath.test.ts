import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { expect, it, vi } from 'vitest'
import busStopPath from '@/pages/api/busStopPath'
import busStopNext from '@/pages/api/busStopNext'
import { getNearbyTagoPlaces, getTagoItems } from './tago'

vi.mock('./tago', { spy: true })

it('does not return a direction when no source can verify the next stop', async () => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  vi.mocked(getTagoItems).mockRejectedValueOnce(new Error('TAGO unavailable'))
  const road = vi.spyOn(axios, 'post')
  const status = vi.fn().mockReturnValue({ end: vi.fn() })
  try {
    await busStopPath(
      { method: 'POST', headers: {}, body: {
        stop: { cityCode: '31070', nodeid: 'GGB214001867' },
        start: { x: 127, y: 37, name: '가재지구입구' },
      } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(status).toHaveBeenCalledWith(502)
    expect(road).not.toHaveBeenCalled()
  } finally {
    road.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('matches a TMAP-only stop to a nearby TAGO stop before resolving the route', async () => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  const tagoStop = { cityCode: '31070', nodeid: 'GGB214000479' }
  vi.mocked(getNearbyTagoPlaces).mockResolvedValueOnce([{
    id: 'tago', name: '서정동주민센터', radius: '0.009', tagoStop,
    pkey: '', navSeq: '', collectionType: '', telNo: '', newAddressList: { newAddress: [] },
  }])
  vi.mocked(getTagoItems)
    .mockResolvedValueOnce([{ routeid: 'GGB214000001', routeno: '1502' }])
    .mockResolvedValueOnce([
      { nodeid: tagoStop.nodeid, nodeord: 98, gpslati: 37.0677333, gpslong: 127.0543833 },
      { nodeid: 'GGB214000478', nodeord: 99, gpslati: 37.0659833, gpslong: 127.0541833 },
    ])
  const search = vi.spyOn(axios, 'get').mockResolvedValue({ data: {} })
  const road = vi.spyOn(axios, 'post').mockResolvedValue({ data: { features: [
    { geometry: { type: 'LineString', coordinates: [[127.05438, 37.06773], [127.05438, 37.06763]] } },
  ] } })
  const status = vi.fn().mockReturnValue({ json: vi.fn() })
  try {
    await busStopPath(
      { method: 'POST', headers: {}, body: { start: { x: 127.05438, y: 37.06773, name: '서정동주민센터[버스정류장]' } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(vi.mocked(getTagoItems)).toHaveBeenCalledWith(expect.any(String), 'test-tago',
      expect.objectContaining({ nodeid: tagoStop.nodeid }), expect.any(AbortSignal))
    expect(road.mock.calls[0][1]).toMatchObject({ endY: 37.0659833 })
    expect(status).toHaveBeenCalledWith(200)
  } finally {
    search.mockRestore()
    road.mockRestore()
    vi.unstubAllEnvs()
  }
})

it.each([true, false])('uses the verified next stop, whether TMAP finds its name (%s) or not', async found => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'test-tago')
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  vi.mocked(getTagoItems)
    .mockResolvedValueOnce([{ routeid: 'route', routeno: '1' }])
    .mockResolvedValueOnce([
      { nodeid: 'current', nodeord: 1, gpslati: 37, gpslong: 127 },
      { nodeid: 'next', nodeord: 2, gpslati: 37, gpslong: 127.001, nodenm: '다음 정류장' },
    ])
  const search = vi.spyOn(axios, 'get').mockResolvedValue({
    data: { searchPoiInfo: { pois: { poi: found ? [
      { name: '다음 정류장[버스정류장]', noorLat: '37', noorLon: '127.0011' },
    ] : [] } } },
  })
  const road = vi.spyOn(axios, 'post').mockResolvedValue({ data: { features: [
    { geometry: { type: 'LineString', coordinates: [[127, 37], [127.0002, 37]] } },
  ] } })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await busStopPath(
      { method: 'POST', headers: {}, body: { stop: { cityCode: '31070', nodeid: 'current' } } } as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(search.mock.calls[0][1]?.params.searchKeyword).toBe('다음 정류장')
    expect(road.mock.calls[0][1]).toMatchObject({ endX: found ? 127.0011 : 127.001 })
    expect(status).toHaveBeenCalledWith(200)
  } finally {
    search.mockRestore()
    road.mockRestore()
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

it('uses the supplied stop coordinates and returns only the first three road points', async () => {
  vi.stubEnv('TMAP_APP_KEY', 'test-tmap')
  const search = vi.spyOn(axios, 'get')
  const coordinates = [[127, 37], [127, 37], [127, 37.0001], [127, 37.0002], [127, 37.0003]]
  const road = vi.spyOn(axios, 'post').mockResolvedValue({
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
    expect(road.mock.calls[0][1]).toMatchObject({ startX: 127, startY: 37, endX: 127, endY: 37.005 })
    expect(status).toHaveBeenCalledWith(200)
    expect(json).toHaveBeenCalledWith({ path: [coordinates[0], coordinates[2], coordinates[3]] })
  } finally {
    road.mockRestore()
    search.mockRestore()
    vi.unstubAllEnvs()
  }
})
