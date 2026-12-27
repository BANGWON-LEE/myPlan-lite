import { findNextBusStop, readBusStopPoint } from '@/util/bus/nextBusStop'
import type { TmapPoiResponse } from '@/types/placeType'
import { getBusStopIds } from '@/util/bus/tago'
import { handleTossCors } from '@/util/common/tossCors'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import type { TmapCoordinate } from '@/types/routeType'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'

function normalizeStopName(value: string) {
  return value.replace(/\[버스정류장\]/g, '').replace(/\s+/g, '').trim()
}

// 노선에서 확인한 다음 정류소 근처에서 이름이 같은 TMAP 정류소의 입구 좌표를 우선 사용한다.
async function getTmapNextStopByName(appkey: string, name: string, center: TmapCoordinate) {
  const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
    'https://apis.openapi.sk.com/tmap/pois',
    {
      headers: { appkey },
      timeout: 3000,
      params: { version: 1, searchKeyword: name, searchType: 'all', searchtypCd: 'R',
        centerLat: center[1], centerLon: center[0], radius: 1, count: 20 },
    },
  )
  const stopName = normalizeStopName(name)
  let closest: TmapCoordinate | undefined
  let closestDistance = 30
  for (const candidate of data?.searchPoiInfo?.pois?.poi ?? []) {
    if (normalizeStopName(candidate.name) !== stopName) continue
    const point = readBusStopPoint(candidate.noorLon, candidate.noorLat)
      ?? readBusStopPoint(candidate.frontLon, candidate.frontLat)
    if (!point) continue
    const distance = getDistanceMeters(
      { latitude: center[1], longitude: center[0] },
      { latitude: point[1], longitude: point[0] },
    )
    if (distance > closestDistance) continue
    closestDistance = distance
    closest = readBusStopPoint(candidate.frontLon, candidate.frontLat) ?? point
  }
  return closest
}

export default async function busStopPath(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'POST')) return
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end()
  }

  const { start, end, stop } = req.body ?? {}
  const startPoint = readBusStopPoint(start?.x, start?.y)
  const endPoint = readBusStopPoint(end?.x, end?.y)
  const providedIds = stop && getBusStopIds(stop)
  if (!providedIds && (!startPoint || (!endPoint && typeof start?.name !== 'string'))) return res.status(400).end()

  const appkey = process.env.TMAP_APP_KEY?.trim()
  if (!appkey) return res.status(503).end()

  try {
    // 이전 클라이언트가 현재 정류소만 보낸 경우에도 같은 노선 조회 로직을 사용한다.
    const route = endPoint ? undefined : await findNextBusStop({
      ids: providedIds,
      start: startPoint,
      name: typeof start?.name === 'string' ? start.name : undefined,
      stopNumber: typeof stop?.stopNumber === 'string' ? stop.stopNumber : undefined,
    })
    const from = route?.from ?? startPoint
    const destination = route?.to ?? endPoint
    const nextName = route?.nextName ?? (typeof end?.name === 'string' ? end.name : undefined)
    const tmapDestination = nextName && destination
      ? await getTmapNextStopByName(appkey, nextName, destination).catch(() => undefined)
      : undefined
    const to = tmapDestination ?? destination
    if (!from || !to || (from[0] === to[0] && from[1] === to[1])) return res.status(404).end()

    const { data } = await axios.post<{
      features?: { geometry?: { type: string; coordinates: unknown } }[]
    }>('https://apis.openapi.sk.com/tmap/routes?version=1', {
      startX: from[0], startY: from[1], endX: to[0], endY: to[1],
      reqCoordType: 'WGS84GEO', resCoordType: 'WGS84GEO',
    }, { headers: { appkey }, timeout: 5000 })

    const path: TmapCoordinate[] = []
    for (const { geometry } of data.features ?? []) {
      if (geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates)) continue
      for (const coordinate of geometry.coordinates) {
        if (!Array.isArray(coordinate)) continue
        const point = readBusStopPoint(coordinate[0], coordinate[1])
        if (!point) continue
        const previous = path.at(-1)
        if (previous && getDistanceMeters(
          { latitude: previous[1], longitude: previous[0] },
          { latitude: point[1], longitude: point[0] },
        ) < 2) continue
        path.push(point)
        if (path.length === 3) return res.status(200).json({ path })
      }
    }
    return path.length >= 2 ? res.status(200).json({ path }) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
