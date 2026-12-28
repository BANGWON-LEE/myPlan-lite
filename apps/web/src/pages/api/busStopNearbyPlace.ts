import type { TmapPoiResponse } from '@/types/placeType'
import { readBusStopPoint } from '@/util/bus/nextBusStop'
import { handleTossCors } from '@/util/common/tossCors'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'

// 지정 좌표를 중심으로 거리순 검색한 첫 장소의 좌표를 반환한다.
export default async function busStopNearbyPlace(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  const center = readBusStopPoint(req.query.x, req.query.y)
  if (!center) return res.status(400).end()
  const appkey = process.env.TMAP_APP_KEY?.trim()
  if (!appkey) return res.status(503).end()

  try {
    const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
      'https://apis.openapi.sk.com/tmap/pois/search/around',
      {
        headers: { appkey },
        timeout: 3000,
        params: {
          version: 1, centerLon: center[0], centerLat: center[1], radius: 1,
          categories: '버스정류장;병원;편의점;약국;식당;은행;영화관;주유소',
          sort: 'distance', count: 1,
        },
      },
    )
    const place = data?.searchPoiInfo?.pois?.poi?.[0]
    const destination = place && (readBusStopPoint(place.frontLon, place.frontLat)
      ?? readBusStopPoint(place.noorLon, place.noorLat))
    return destination ? res.status(200).json({ destination, name: place.name }) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
