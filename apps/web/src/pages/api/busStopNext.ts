import { findNextBusStop, readBusStopPoint } from '@/util/bus/nextBusStop'
import { getBusStopIds } from '@/util/bus/tago'
import { handleTossCors } from '@/util/common/tossCors'
import type { NextApiRequest, NextApiResponse } from 'next'

// 선택한 정류소의 다음 정차 지점과 노선 정보를 반환한다.
export default async function busStopNext(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'POST')) return
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end()
  }

  const { stop, start } = req.body ?? {}
  const ids = stop && getBusStopIds(stop)
  const point = readBusStopPoint(start?.x, start?.y)
  if (!ids && !point) return res.status(400).end()
  if (!process.env.TAGO_SERVICE_KEY?.trim() && !process.env.GBIS_SERVICE_KEY?.trim()) {
    return res.status(503).end()
  }

  const signal = AbortSignal.timeout(3000)
  try {
    const route = await findNextBusStop({
      ids, start: point,
      stopNumber: typeof stop?.stopNumber === 'string' ? stop.stopNumber : undefined,
    }, signal)
    signal.throwIfAborted()
    return route ? res.status(200).json(route) : res.status(404).end()
  } catch {
    if (signal.aborted) {
      return res.status(504).json({ error: 'Next bus stop lookup timed out' })
    }
    return res.status(502).end()
  }
}
