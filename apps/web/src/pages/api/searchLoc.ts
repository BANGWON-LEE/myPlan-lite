import { supplementTagoStops } from '@/util/bus/supplementTagoStops'
import { getNearbyTagoPlaces, getBusStopCoordinates, normalizeBusStopName } from '@/util/bus/tago'
import { handleTossCors } from '@/util/common/tossCors'
import { setResListCnt } from '@/util/route/RouteFunctions'
import axios from 'axios'
import { NextApiRequest, NextApiResponse } from 'next'

export default async function getSearchLoc(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (handleTossCors(req, res, 'GET')) return

  const { latitude, longitude, purpose, time } = req.query
  // 버스 정류소의 위치와 이름은 TAGO 목록에서 가져온다.
  if (purpose === '버스정류장') {
    const coordinates = getBusStopCoordinates({ gpsLati: latitude, gpsLong: longitude })
    if (!coordinates) return res.status(400).json({ error: 'Invalid bus stop coordinates' })
    const serviceKey = process.env.TAGO_SERVICE_KEY?.trim()
    if (!serviceKey) return res.status(503).json({ error: 'Bus stop search is unavailable' })

    // 화면의 10·20·30분 옵션은 time 쿼리에 각각 1·5·10으로 전달된다.
    const radius = time === '10' || time === '5' ? time : '1'
    const { tagoCount, tmapCount, displayCount } = {
      '1': { tagoCount: 10, tmapCount: 14, displayCount: 6 },
      '5': { tagoCount: 20, tmapCount: 18, displayCount: 10 },
      '10': { tagoCount: 30, tmapCount: 24, displayCount: 16 },
    }[radius]
    try {
      const stops = await getNearbyTagoPlaces(serviceKey, coordinates, tagoCount)
      const appkey = process.env.TMAP_APP_KEY?.trim()
      const supplemental = appkey
        ? await supplementTagoStops(stops, coordinates, { serviceKey, appkey, radius, count: tmapCount })
          .catch(() => [])
        : []
      const byId = new Map(stops.map(stop => [stop.id, stop]))
      for (const stop of supplemental) {
        if (!byId.has(stop.id)) byId.set(stop.id, stop)
      }
      const orderedStops = [...byId.values()].sort((a, b) => Number(a.radius) - Number(b.radius))
      const stopsByCoordinates = new Map<string, { baseName: string; names: Set<string> }>()
      const places = orderedStops.filter(stop => {
        const key = `${Number(stop.noorLat)}:${Number(stop.noorLon)}`
        const name = normalizeBusStopName(stop.name).toLowerCase()
        const baseName = name.replace(/[a-z0-9]+$/, '')
        const existing = stopsByCoordinates.get(key)
        if (!existing) {
          stopsByCoordinates.set(key, { baseName, names: new Set([name]) })
          return true
        }
        if (!baseName || existing.baseName !== baseName || existing.names.has(name)) return false
        existing.names.add(name)
        return true
      }).slice(0, displayCount)
      const count = String(places.length)
      return res.status(200).json({ searchPoiInfo: { count, totalCount: count, page: '1', pois: { poi: places } } })
    } catch {
      return res.status(502).json({ error: 'Could not search nearby bus stops' })
    }
  }

  const headers = { appkey: process.env.TMAP_APP_KEY }
  const categories = purpose === '지하철역' ? '지하철' : undefined
  const params = {
    version: 1,
    centerLon: longitude,
    centerLat: latitude,
    radius: time,
    count: setResListCnt(time as string),
    ...(categories
      ? { categories, sort: 'distance' }
      : { searchKeyword: purpose, searchType: 'all', searchtypCd: 'R' }),
  }

  const result = await axios.get(
    categories
      ? 'https://apis.openapi.sk.com/tmap/pois/search/around'
      : 'https://apis.openapi.sk.com/tmap/pois',
    { headers, params },
  )

  return res.status(200).json(result.status === 204 ? {} : result.data)
}

// 추천 경로 알려주기 (가까운 순, default)
// 현재 위치에서 가장 가까운 장소 값을 가져옴 --> 여기서 걷는 경로를 통해 polyLine 그리기
// 추가적으로 다른 목적이 더 있다면 해당 장소에서 또 가까운 장소를 추천 --> polyLine 그리기
