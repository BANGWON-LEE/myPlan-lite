import { readBusStopPoint } from '@/util/bus/nextBusStop'
import { handleTossCors } from '@/util/common/tossCors'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import type { TmapCoordinate } from '@/types/routeType'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'

type TransitLeg = {
  mode?: string
  start?: { lon?: number | string; lat?: number | string }
  passShape?: { linestring?: string }
}

function distanceBetween(from: TmapCoordinate, to: TmapCoordinate) {
  return getDistanceMeters(
    { latitude: from[1], longitude: from[0] },
    { latitude: to[1], longitude: to[0] },
  )
}

async function getTransitPath(from: TmapCoordinate, to: TmapCoordinate, appkey: string) {
  const { data } = await axios.post<{
    metaData?: { plan?: { itineraries?: { legs?: TransitLeg[] }[] } }
  }>(
    'https://apis.openapi.sk.com/transit/routes',
    { startX: String(from[0]), startY: String(from[1]), endX: String(to[0]), endY: String(to[1]), count: 3 },
    { headers: { appKey: appkey, Accept: 'application/json' }, timeout: 3000 },
  )

  let closestPath: TmapCoordinate[] | undefined
  let closestDistance = 35
  for (const itinerary of data?.metaData?.plan?.itineraries ?? []) {
    const leg = itinerary.legs?.find(section => section.mode && section.mode !== 'WALK')
    if (leg?.mode !== 'BUS' || typeof leg.passShape?.linestring !== 'string') continue
    const boardingStop = readBusStopPoint(leg.start?.lon, leg.start?.lat)
    if (!boardingStop) continue
    const distance = distanceBetween(from, boardingStop)
    if (distance > closestDistance) continue

    const path: TmapCoordinate[] = []
    for (const pair of leg.passShape.linestring.trim().split(/\s+/)) {
      const [x, y] = pair.split(',')
      const point = readBusStopPoint(x, y)
      const previous = path.at(-1)
      if (!point || (previous && distanceBetween(previous, point) < 2)) continue
      path.push(point)
      if (path.length === 4) break
    }
    if (path.length < 2) continue
    closestPath = path
    closestDistance = distance
  }
  return closestPath
}

// 버스 탑승 구간의 시작 좌표를 우선 사용하고, 필요한 경우 자동차 경로를 조회한다.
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
  const transitKey = process.env.TMAP_TRANSIT_APP_KEY?.trim() || appkey
  if (!transitKey) return res.status(503).end()

  const transitPath = await getTransitPath(from, to, transitKey).catch(() => undefined)
  if (transitPath) return res.status(200).json({ path: transitPath, source: 'transit' })
  if (!appkey) return res.status(404).end()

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
        if (previous && distanceBetween(previous, point) < 2) continue
        path.push(point)
        if (path.length === 4) return res.status(200).json({ path })
      }
    }
    return path.length >= 2 ? res.status(200).json({ path }) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
