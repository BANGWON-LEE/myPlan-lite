import axios from 'axios'
import { afterEach, expect, it, vi } from 'vitest'
import { getBusStopDirection } from '@/features/route/api/api'

const stop = { x: 127, y: 37, name: '정류장', tagoStop: { cityCode: '31070', nodeid: 'stop' } }
const nextStop = { from: [127, 37], to: [127.001, 37], nextName: '다음 정류장' }
const path = [[127, 37], [127.0001, 37], [127.0002, 37], [127.0003, 37]]

afterEach(() => vi.restoreAllMocks())

it.each([true, false])('resolves the destination before fetching the road path (TMAP match: %s)', async found => {
  const post = vi.spyOn(axios, 'post')
    .mockResolvedValueOnce({ data: nextStop })
    .mockResolvedValueOnce({ data: { path } })
  const get = vi.spyOn(axios, 'get')
  if (found) {
    get.mockResolvedValueOnce({ data: { destination: [127.0011, 37] } })
  } else {
    get.mockRejectedValueOnce(new Error('Missing stop'))
      .mockResolvedValueOnce({ data: { destination: [127.0012, 37], name: '근처 장소' } })
      .mockResolvedValueOnce({ data: { destination: [127.0013, 37] } })
  }

  await expect(getBusStopDirection(stop, new AbortController().signal)).resolves.toBe(90)
  expect(post).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/api\/busStopNext$/), {
    start: { x: 127, y: 37 },
    stop: { cityCode: '31070', nodeid: 'stop' },
  }, expect.objectContaining({ signal: expect.any(AbortSignal) }))
  expect(get).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/api\/busStopTmapMatch$/),
    expect.objectContaining({ params: { x: 127.001, y: 37, name: nextStop.nextName } }))
  expect(get).toHaveBeenCalledTimes(found ? 1 : 3)
  if (!found) {
    expect(get).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/api\/busStopNearbyPlace$/),
      expect.objectContaining({ params: { x: 127.001, y: 37 } }))
    expect(get).toHaveBeenNthCalledWith(3, expect.stringMatching(/\/api\/busStopTmapMatch$/),
      expect.objectContaining({ params: { x: 127.0012, y: 37, name: '근처 장소', type: 'place' } }))
  }
  expect(post).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/api\/busStopPath$/), {
    start: { x: 127, y: 37 },
    end: { x: found ? 127.0011 : 127.0013, y: 37 },
  }, expect.objectContaining({ signal: expect.any(AbortSignal) }))
})

it('does not search TMAP without a next-stop coordinate', async () => {
  const post = vi.spyOn(axios, 'post').mockRejectedValueOnce(new Error('Next stop unavailable'))
  const get = vi.spyOn(axios, 'get')

  await expect(getBusStopDirection(stop, new AbortController().signal)).resolves.toBeNull()
  expect(post).toHaveBeenCalledOnce()
  expect(get).not.toHaveBeenCalled()
})

it('does not make a fallback request after the selection has been canceled', async () => {
  const controller = new AbortController()
  const error = new Error('Canceled')
  const post = vi.spyOn(axios, 'post').mockImplementationOnce(async () => {
    controller.abort()
    throw error
  })

  await expect(getBusStopDirection(stop, controller.signal)).rejects.toBe(error)
  expect(post).toHaveBeenCalledOnce()
})
