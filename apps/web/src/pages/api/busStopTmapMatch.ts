import { readBusStopPoint } from '@/util/bus/nextBusStop'
import type { TmapPoiResponse } from '@/types/placeType'
import type { TmapCoordinate } from '@/types/routeType'
import { handleTossCors } from '@/util/common/tossCors'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'

function normalizeStopName(name: string) {
  return name.replace(/\[버스정류장\]|\s+/g, '')
}

// 이름과 위치가 일치하는 TMAP 장소를 찾는다. 기본 검색 대상은 버스 정류소다.
export default async function busStopTmapMatch(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  const { x, y, name, type } = req.query
  const center = readBusStopPoint(x, y)
  const stopName = typeof name === 'string' ? normalizeStopName(name) : ''
  if (!center || !stopName) return res.status(400).end()
  const appkey = process.env.TMAP_APP_KEY?.trim()
  if (!appkey) return res.status(503).end()

  try {
    const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
      'https://apis.openapi.sk.com/tmap/pois',
      {
        headers: { appkey },
        timeout: 3000,
        params: {
          version: 1, searchKeyword: name, searchType: 'all', searchtypCd: 'R',
          centerLon: center[0], centerLat: center[1], radius: 1, count: 20,
        },
      },
    )

    let closest: TmapCoordinate | undefined
    let closestDistance = 30
    for (const candidate of data?.searchPoiInfo?.pois?.poi ?? []) {
      if (type !== 'place' && !/버스정류장/.test(`${candidate.name} ${candidate.middleBizName ?? ''}`)) continue
      if (normalizeStopName(candidate.name) !== stopName) continue
      const entrance = readBusStopPoint(candidate.frontLon, candidate.frontLat)
      const point = readBusStopPoint(candidate.noorLon, candidate.noorLat) ?? entrance
      if (!point) continue

      const distance = getDistanceMeters(
        { latitude: center[1], longitude: center[0] },
        { latitude: point[1], longitude: point[0] },
      )
      if (distance > closestDistance) continue
      closestDistance = distance
      closest = entrance ?? point
    }
    return closest ? res.status(200).json({ destination: closest }) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
