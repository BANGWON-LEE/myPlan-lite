import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { expect, it, vi } from 'vitest'
import { getNearbyTagoPlaces } from '@/util/bus/tago'
import getSearchLoc from '@/pages/api/searchLoc'

vi.mock('@/util/bus/tago', { spy: true })

it.each([['1', 6, 10], ['5', 10, 20], ['10', 16, 30]])(
  'returns only TAGO stops for time %s with a limit of %i',
  async (time, limit, requestCount) => {
    vi.stubEnv('TAGO_SERVICE_KEY', 'tago-test-key')
    vi.stubEnv('TMAP_APP_KEY', '')
    const sharedStop = {
      id: '31070:tago', name: '공통 정류장', radius: '0.123', pkey: '',
      noorLat: '37.001', noorLon: '127.000', navSeq: '', collectionType: '',
      telNo: '', newAddressList: { newAddress: [] },
      tagoStop: { cityCode: '31070', nodeid: 'tago' },
    }
    vi.mocked(getNearbyTagoPlaces).mockResolvedValue([
      sharedStop,
      { ...sharedStop, id: 'duplicate-coordinates', noorLon: '127',
        tagoStop: { cityCode: '31070', nodeid: 'duplicate-stop' } },
      { ...sharedStop, id: 'stop-a', name: '공통 정류장A' },
      { ...sharedStop, id: 'stop-1', name: '공통 정류장 1' },
      { ...sharedStop, id: 'duplicate-stop-a', name: '공통정류장 A' },
      { ...sharedStop, id: 'unrelated-stop', name: '다른 정류장B' },
      ...Array.from({ length: 17 }, (_, index) => ({
        ...sharedStop,
        id: `only-tago-${index}`,
        name: `TAGO 정류장 ${index}`,
        noorLat: String(37.002 + index * 0.001),
        tagoStop: { cityCode: '31070', nodeid: `tago-${index}` },
      })),
    ])
    const tmap = vi.spyOn(axios, 'get')
    const json = vi.fn()
    const status = vi.fn().mockReturnValue({ json })
    try {
      await getSearchLoc(
        { method: 'GET', headers: {}, query: { latitude: '37', longitude: '127', purpose: '버스정류장', time } } as unknown as NextApiRequest,
        { status, setHeader: vi.fn() } as unknown as NextApiResponse,
      )
      expect(status).toHaveBeenCalledWith(200)
      expect(getNearbyTagoPlaces).toHaveBeenLastCalledWith(
        'tago-test-key', { gpsLati: '37', gpsLong: '127' }, requestCount,
      )
      expect(tmap).not.toHaveBeenCalled()
      const places = json.mock.calls[0][0].searchPoiInfo.pois.poi
      expect(places).toHaveLength(limit)
      expect(places[0]).toMatchObject({ id: sharedStop.id, name: sharedStop.name, tagoStop: sharedStop.tagoStop })
      expect(places.slice(1, 4).map(({ id }: { id: string }) => id)).toEqual(['stop-a', 'stop-1', 'only-tago-0'])
      expect(places).not.toContainEqual(expect.objectContaining({ id: 'duplicate-coordinates' }))
      expect(places).not.toContainEqual(expect.objectContaining({ id: 'duplicate-stop-a' }))
      expect(places).not.toContainEqual(expect.objectContaining({ id: 'unrelated-stop' }))
    } finally {
      tmap.mockRestore()
      vi.unstubAllEnvs()
    }
  },
)

it('adds only TMAP candidates whose name and location are confirmed by TAGO', async () => {
  vi.stubEnv('TAGO_SERVICE_KEY', 'tago-test-key')
  vi.stubEnv('TMAP_APP_KEY', 'tmap-test-key')
  vi.mocked(getNearbyTagoPlaces).mockResolvedValue([{
    id: '25:original', name: '출발 정류소', radius: '0.1', pkey: '',
    noorLat: '37.001', noorLon: '127', navSeq: '', collectionType: '',
    telNo: '', newAddressList: { newAddress: [] },
    tagoStop: { cityCode: '25', nodeid: 'original' },
  }])
  const lookup = vi.spyOn(axios, 'get').mockImplementation(async (url, config) => {
    if (url.includes('tmap/pois')) {
      return { data: { searchPoiInfo: { pois: { poi: [
        { name: '보완정류소[버스정류장]', noorLat: '37.002', noorLon: '127' },
        { name: '미확인정류소[버스정류장]', noorLat: '37.003', noorLon: '127' },
      ] } } } }
    }
    const name = config?.params.get('nodeNm')
    expect(config?.params.get('cityCode')).toBe('25')
    return { data: { response: { header: { resultCode: '00' }, body: { items: { item: [
      { nodeid: 'confirmed', nodenm: name === '보완정류소' ? '보완 정류소' : '미확인정류소',
        gpslati: name === '보완정류소' ? 37.00205 : 37.01, gpslong: 127, nodeno: 10001 },
    ] } } } } }
  })
  const json = vi.fn()
  const status = vi.fn().mockReturnValue({ json })
  try {
    await getSearchLoc(
      { method: 'GET', headers: {}, query: { latitude: '37', longitude: '127', purpose: '버스정류장', time: '1' } } as unknown as NextApiRequest,
      { status, setHeader: vi.fn() } as unknown as NextApiResponse,
    )
    expect(status).toHaveBeenCalledWith(200)
    expect(json.mock.calls[0][0].searchPoiInfo.pois.poi).toEqual([
      expect.objectContaining({ id: '25:original' }),
      expect.objectContaining({
        id: '25:confirmed', name: '보완 정류소', noorLat: '37.00205',
        tagoStop: { cityCode: '25', nodeid: 'confirmed', stopNumber: '10001' },
      }),
    ])
  } finally {
    lookup.mockRestore()
    vi.unstubAllEnvs()
  }
})
