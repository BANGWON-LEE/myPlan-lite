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
  }

  await expect(getBusStopDirection(stop, new AbortController().signal)).resolves.toBe(90)
  expect(post).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/api\/busStopNext$/), {
    start: { x: 127, y: 37 },
    stop: { cityCode: '31070', nodeid: 'stop' },
  }, expect.objectContaining({ signal: expect.any(AbortSignal) }))
  expect(get).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/api\/busStopTmapMatch$/),
    expect.objectContaining({ params: { x: 127.001, y: 37, name: nextStop.nextName } }))
  expect(get).toHaveBeenCalledTimes(found ? 1 : 2)
  if (!found) {
    expect(get).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/api\/busStopNearbyPlace$/),
      expect.objectContaining({ params: { x: 127.001, y: 37 } }))
  }
  expect(post).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/api\/busStopPath$/), {
    start: { x: 127, y: 37 },
    end: { x: found ? 127.0011 : 127.0012, y: 37 },
  }, expect.objectContaining({ signal: expect.any(AbortSignal) }))
})

it('reverses the opposite stop bearing before searching nearby places', async () => {
  const oppositeStop = { ...stop, y: 37.0001, tagoStop: { cityCode: '31070', nodeid: 'opposite' } }
  const oppositeNext = { from: [127, 37.0001], to: [127.001, 37.0001], nextName: '반대편 다음 정류장' }
  const post = vi.spyOn(axios, 'post')
    .mockResolvedValueOnce({ data: nextStop })
    .mockResolvedValueOnce({ data: oppositeNext })
    .mockResolvedValueOnce({ data: { path: [] } })
  const get = vi.spyOn(axios, 'get')
    .mockRejectedValueOnce(new Error('Missing stop'))
    .mockResolvedValueOnce({ data: { destination: oppositeNext.to } })

  await expect(getBusStopDirection(stop, new AbortController().signal, oppositeStop)).resolves.toBe(270)
  expect(post).toHaveBeenNthCalledWith(2, expect.stringMatching(/busStopNext$/),
    expect.objectContaining({ stop: oppositeStop.tagoStop }), expect.anything())
  expect(get).toHaveBeenCalledTimes(2)
  expect(get.mock.calls.every(([url]) => url.endsWith('/busStopTmapMatch'))).toBe(true)
})

it('searches around the current stop when there is no next-stop coordinate', async () => {
  vi.spyOn(axios, 'post')
    .mockRejectedValueOnce(new Error('Next stop unavailable'))
    .mockResolvedValueOnce({ data: { path } })
  const get = vi.spyOn(axios, 'get').mockResolvedValueOnce({ data: { destination: [127.001, 37] } })

  await expect(getBusStopDirection(stop, new AbortController().signal)).resolves.toBe(90)
  expect(get).toHaveBeenCalledWith(expect.stringMatching(/busStopNearbyPlace$/),
    expect.objectContaining({ params: { x: 127, y: 37 } }))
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
