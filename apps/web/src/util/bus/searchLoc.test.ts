import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { expect, it, vi } from 'vitest'
import { getNearbyTagoPlaces } from '@/util/bus/tago'
import getSearchLoc from '@/pages/api/searchLoc'

vi.mock('@/util/bus/tago', { spy: true })

it.each([['1', 8, '127'], ['5', 12, '127.0001'], ['10', 18, '127.0001']])(
  'combines both sources and applies time %s with a limit of %i',
  async (time, limit, tmapLongitude) => {
    vi.stubEnv('TAGO_SERVICE_KEY', 'tago-test-key')
    vi.stubEnv('TMAP_APP_KEY', 'tmap-test-key')
    const sharedStop = {
      id: '31070:tago', name: '공통 정류장', radius: '0.123', pkey: '',
      noorLat: '37.001', noorLon: '127.000', navSeq: '', collectionType: '',
      telNo: '', newAddressList: { newAddress: [] },
      tagoStop: { cityCode: '31070', nodeid: 'tago' },
    }
    vi.mocked(getNearbyTagoPlaces).mockResolvedValue([sharedStop])
    const tmap = vi.spyOn(axios, 'get').mockResolvedValue({
      data: { searchPoiInfo: { pois: { poi: [
        { ...sharedStop, id: 'tmap', name: '공통 정류장[버스정류장]', pkey: '101', tagoStop: undefined, noorLon: tmapLongitude },
        ...Array.from({ length: 17 }, (_, index) => ({
          ...sharedStop, id: `only-tmap-${index}`, pkey: '102', tagoStop: undefined,
          noorLat: String(37.002 + index * 0.001),
        })),
      ] } } },
    })
    const json = vi.fn()
    const status = vi.fn().mockReturnValue({ json })
    try {
      await getSearchLoc(
        { method: 'GET', headers: {}, query: { latitude: '37', longitude: '127', purpose: '버스정류장', time } } as unknown as NextApiRequest,
        { status, setHeader: vi.fn() } as unknown as NextApiResponse,
      )
      expect(status).toHaveBeenCalledWith(200)
      const places = json.mock.calls[0][0].searchPoiInfo.pois.poi
      expect(places).toHaveLength(limit)
      expect(places[0]).toMatchObject({ id: sharedStop.id, pkey: '101', tagoStop: sharedStop.tagoStop })
      expect(places[1].id).toBe('only-tmap-0')
    } finally {
      tmap.mockRestore()
      vi.unstubAllEnvs()
    }
  },
)
