import { getBusStopIds, getTagoItems, type TagoStopParams } from '@/util/bus/tago'
import { handleTossCors } from '@/util/common/tossCors'
import type { NextApiRequest, NextApiResponse } from 'next'

type TagoArrival = {
  routeno: string | number
  arrtime: string | number
}

// 도시 코드와 정류소 ID를 검증하고 TAGO의 실시간 도착 예측을 반환한다.
export default async function busArrivals(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  res.setHeader('Cache-Control', 'no-store')
  const stop = getBusStopIds(req.query)
  if (!stop) {
    return res.status(400).json({ error: 'Invalid bus stop identifiers' })
  }

  const serviceKey = process.env.TAGO_SERVICE_KEY?.trim()
  if (!serviceKey)
    return res.status(503).json({ error: 'Bus arrivals are unavailable' })

  const timeout = AbortSignal.timeout(10500)
  try {
    const stopArrivals = await getTagoArrivals(serviceKey, stop, timeout)
    const arrivals = formatArrivals(stopArrivals)
    return res.status(200).json({ stopId: stop.nodeid, cityCode: stop.cityCode, arrivals })
  } catch {
    if (timeout.aborted)
      return res.status(504).json({ error: 'Bus arrivals timed out' })
    return res.status(502).json({ error: 'Could not fetch bus arrivals' })
  }
}

function getTagoArrivals(
  serviceKey: string,
  stopParams: TagoStopParams,
  signal: AbortSignal,
) {
  return getTagoItems<TagoArrival>(
    'ArvlInfoInqireService/getSttnAcctoArvlPrearngeInfoList',
    serviceKey,
    { cityCode: stopParams.cityCode, nodeId: stopParams.nodeid, numOfRows: '100' },
    signal,
  )
}

// 유효한 도착 시간을 초 단위로 정리하고 가까운 도착 순으로 정렬한다.
function formatArrivals(items: TagoArrival[]) {
  return items
    .map(({ routeno, arrtime }) => ({ route: String(routeno), seconds: Number(arrtime) }))
    .filter(({ seconds }) => Number.isFinite(seconds) && seconds >= 0)
    .sort((a, b) => a.seconds - b.seconds)
}
