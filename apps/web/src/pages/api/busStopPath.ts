import { readBusStopPoint } from '@/util/bus/nextBusStop'
import { handleTossCors } from '@/util/common/tossCors'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import type { TmapCoordinate } from '@/types/routeType'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'

// 확정된 두 좌표 사이 자동차 경로의 시작 지점만 반환한다.
export default async function busStopPath(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (handleTossCors(req, res, 'POST')) return
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end()
  }

  const { start, end } = req.body ?? {}
  const from = readBusStopPoint(start?.x, start?.y)
  const to = readBusStopPoint(end?.x, end?.y)
  if (!from || !to || (from[0] === to[0] && from[1] === to[1])) {
    return res.status(400).end()
  }

  const appkey = process.env.TMAP_APP_KEY?.trim()
  if (!appkey) return res.status(503).end()

  try {
    const { data } = await axios.post<{
      features?: { geometry?: { type: string; coordinates: unknown } }[]
    }>(
      'https://apis.openapi.sk.com/tmap/routes?version=1',
      {
        startX: from[0],
        startY: from[1],
        endX: to[0],
        endY: to[1],
        reqCoordType: 'WGS84GEO',
        resCoordType: 'WGS84GEO',
      },
      { headers: { appkey }, timeout: 5000 },
    )

    const path: TmapCoordinate[] = []
    for (const { geometry } of data.features ?? []) {
      if (
        geometry?.type !== 'LineString' ||
        !Array.isArray(geometry.coordinates)
      )
        continue
      for (const coordinate of geometry.coordinates) {
        if (!Array.isArray(coordinate)) continue
        const point = readBusStopPoint(coordinate[0], coordinate[1])
        if (!point) continue
        const previous = path.at(-1)
        if (
          previous &&
          getDistanceMeters(
            { latitude: previous[1], longitude: previous[0] },
            { latitude: point[1], longitude: point[0] },
          ) < 2
        )
          continue
        path.push(point)
        if (path.length === 4) return res.status(200).json({ path })
      }
    }
    return path.length >= 2 ? res.status(200).json({ path }) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
