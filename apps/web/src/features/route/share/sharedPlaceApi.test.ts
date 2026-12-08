import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { afterEach, describe, expect, it, vi } from 'vitest'
import getSharedPlace from '@/pages/api/shared-place'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllEnvs()
})

function mockResponse() {
  const response = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() }
  return { response, res: response as unknown as NextApiResponse }
}

describe('shared place lookup API', () => {
  it('passes the name and coordinates as TMAP parameters and returns card fields', async () => {
    vi.stubEnv('TMAP_APP_KEY', 'test-key')
    vi.mocked(axios.get).mockResolvedValue({
      data: {
        searchPoiInfo: {
          pois: {
            poi: [{
              name: 'A & B 약국',
              pnsLat: '37',
              pnsLon: '127',
              middleBizName: '약국',
              telNo: '02-123-4567',
              newAddressList: { newAddress: [{ fullAddressRoad: '서울시 예시로 1' }] },
            }],
          },
        },
      },
    })
    const { response, res } = mockResponse()
    const req = {
      method: 'GET',
      query: { name: 'A & B 약국', latitude: '37', longitude: '127' },
    } as unknown as NextApiRequest

    await getSharedPlace(req, res)

    expect(axios.get).toHaveBeenCalledWith('https://apis.openapi.sk.com/tmap/pois',
      expect.objectContaining({
        params: expect.objectContaining({
          searchKeyword: 'A & B 약국', centerLat: 37, centerLon: 127, radius: 1, count: 10,
        }),
      }),
    )
    expect(response.status).toHaveBeenCalledWith(200)
    expect(response.json).toHaveBeenCalledWith({
      name: 'A & B 약국', category: '약국', phone: '02-123-4567', address: '서울시 예시로 1',
    })
  })

  it('rejects invalid coordinates before calling TMAP', async () => {
    const { response, res } = mockResponse()
    await getSharedPlace({
      method: 'GET', query: { name: '약국', latitude: '91', longitude: '127' },
    } as unknown as NextApiRequest, res)

    expect(response.status).toHaveBeenCalledWith(400)
    expect(axios.get).not.toHaveBeenCalled()
  })
})
