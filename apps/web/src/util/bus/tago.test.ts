import axios from 'axios'
import { expect, it, vi } from 'vitest'
import { getNearbyTagoPlaces } from './tago'

it('shares in-flight and cached TAGO searches for the same coordinates', async () => {
  const request = vi.spyOn(axios, 'get').mockResolvedValue({
    data: { response: { header: { resultCode: '00' }, body: { totalCount: 0 } } },
  })

  try {
    const coordinates = { gpsLati: '37.04', gpsLong: '127.06' }
    const first = getNearbyTagoPlaces('test-key', coordinates)
    expect(getNearbyTagoPlaces('test-key', coordinates)).toBe(first)
    await expect(first).resolves.toEqual([])
    await expect(getNearbyTagoPlaces('test-key', coordinates)).resolves.toEqual([])
    expect(request).toHaveBeenCalledTimes(1)
  } finally {
    request.mockRestore()
  }
})
