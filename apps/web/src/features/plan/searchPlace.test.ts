import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { afterEach, expect, it, vi } from 'vitest'
import searchPlace from '@/pages/api/searchPlace'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllEnvs()
})

function response() {
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() }
  return { res, nextRes: res as unknown as NextApiResponse }
}

it('searches TMAP by name and returns places with valid longitude and latitude', async () => {
  vi.stubEnv('TMAP_APP_KEY', 'test-key')
  vi.mocked(axios.get).mockResolvedValue({
    data: { searchPoiInfo: { pois: { poi: [
      { id: 'city-hall', name: '서울시청', pnsLat: '37.5665', pnsLon: '126.978', upperAddrName: '서울' },
      { id: 'invalid', name: '좌표 없음', pnsLat: '', pnsLon: '126.978' },
    ] } } },
  })
  const { res, nextRes } = response()
  await searchPlace({ method: 'GET', query: { purpose: ' 서울 & 시청 ' } } as unknown as NextApiRequest, nextRes)

  expect(axios.get).toHaveBeenCalledWith('https://apis.openapi.sk.com/tmap/pois', expect.objectContaining({
    params: expect.objectContaining({ searchKeyword: '서울 & 시청', resCoordType: 'WGS84GEO' }),
  }))
  expect(res.status).toHaveBeenCalledWith(200)
  expect(res.json).toHaveBeenCalledWith({ places: [{
    id: 'city-hall', name: '서울시청', address: '서울', latitude: 37.5665, longitude: 126.978,
  }] })
})

it('rejects repeated purpose parameters before calling TMAP', async () => {
  const { res, nextRes } = response()
  await searchPlace({ method: 'GET', query: { purpose: ['서울', '시청'] } } as unknown as NextApiRequest, nextRes)
  expect(res.status).toHaveBeenCalledWith(400)
  expect(axios.get).not.toHaveBeenCalled()
})
