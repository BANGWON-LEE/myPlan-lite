import { getBusStopCoordinates, resolveTagoStop } from '@/util/bus/tago'
import { handleTossCors } from '@/util/common/tossCors'
import type { NextApiRequest, NextApiResponse } from 'next'

// 정류소 ID가 없는 장소의 좌표를 TAGO 정류소 식별자로 변환하는 API다.
export default async function busStop(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  res.setHeader('Cache-Control', 'no-store')
  const coordinates = getBusStopCoordinates(req.query)
  if (!coordinates) return res.status(400).json({ error: 'Invalid bus stop coordinates' })

  const serviceKey = process.env.TAGO_SERVICE_KEY?.trim()
  if (!serviceKey) return res.status(503).json({ error: 'Bus stop lookup is unavailable' })

  try {
    const stop = await resolveTagoStop(serviceKey, coordinates)
    if (!stop) return res.status(404).json({ error: 'Bus stop not found' })
    return res.status(200).json(stop)
  } catch {
    return res.status(502).json({ error: 'Could not look up bus stop' })
  }
}
