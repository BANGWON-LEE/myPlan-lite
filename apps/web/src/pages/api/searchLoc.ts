import { getNearbyTagoPlaces, getBusStopCoordinates } from '@/util/bus/tago'
import type { TmapPoiItem, TmapPoiResponse } from '@/types/placeType'
import { handleTossCors } from '@/util/common/tossCors'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import { setResListCnt } from '@/util/route/RouteFunctions'
import axios from 'axios'
import { NextApiRequest, NextApiResponse } from 'next'

export default async function getSearchLoc(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (handleTossCors(req, res, 'GET')) return

  const { latitude, longitude, purpose, time } = req.query
  // 현재 위치와 선택한 출발지 모두 두 정류장 API의 검색 중심으로 사용한다.
  if (purpose === '버스정류장') {
    const coordinates = getBusStopCoordinates({ gpsLati: latitude, gpsLong: longitude })
    if (!coordinates) return res.status(400).json({ error: 'Invalid bus stop coordinates' })
    const serviceKey = process.env.TAGO_SERVICE_KEY?.trim()
    const appkey = process.env.TMAP_APP_KEY?.trim()
    if (!serviceKey && !appkey) return res.status(503).json({ error: 'Bus stop search is unavailable' })

    // 화면의 10·20·30분 옵션은 time 쿼리에 각각 1·5·10으로 전달된다.
    const radius = time === '10' || time === '5' ? time : '1'
    const limit = radius === '10' ? 18 : radius === '5' ? 12 : 8
    const requests: Promise<TmapPoiItem[]>[] = []
    if (serviceKey) requests.push(getNearbyTagoPlaces(serviceKey, coordinates))
    if (appkey) requests.push(getTmapBusStops(appkey, coordinates, radius))
    const results = await Promise.allSettled(requests)
    if (results.every(result => result.status === 'rejected')) {
      return res.status(502).json({ error: 'Could not search nearby bus stops' })
    }

    const stops = results.flatMap(result => result.status === 'fulfilled' ? result.value : [])
    const places = mergeBusStops(stops, coordinates).slice(0, limit)
    const count = String(places.length)
    return res.status(200).json({ searchPoiInfo: { count, totalCount: count, page: '1', pois: { poi: places } } })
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

type StopCoordinates = NonNullable<ReturnType<typeof getBusStopCoordinates>>

async function getTmapBusStops(appkey: string, coordinates: StopCoordinates, radius: string) {
  const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
    'https://apis.openapi.sk.com/tmap/pois/search/around',
    {
      headers: { appkey },
      timeout: 5000,
      params: {
        version: 1,
        centerLat: coordinates.gpsLati,
        centerLon: coordinates.gpsLong,
        categories: '버스정류장',
        sort: 'distance',
        radius,
        count: 18,
      },
    },
  )
  return data?.searchPoiInfo?.pois?.poi ?? []
}

function mergeBusStops(stops: TmapPoiItem[], coordinates: StopCoordinates) {
  const center = { latitude: Number(coordinates.gpsLati), longitude: Number(coordinates.gpsLong) }
  const byCoordinate = new Map<string, TmapPoiItem>()
  const matchedTagoStops = new Set<string>()
  for (const stop of stops) {
    const location = getBusStopCoordinates({ gpsLati: stop.noorLat, gpsLong: stop.noorLon })
      ?? getBusStopCoordinates({ gpsLati: stop.pnsLat, gpsLong: stop.pnsLon })
      ?? getBusStopCoordinates({ gpsLati: stop.frontLat, gpsLong: stop.frontLon })
    if (!location) continue

    const point = { latitude: Number(location.gpsLati), longitude: Number(location.gpsLong) }
    const key = `${point.latitude}:${point.longitude}`
    const place = {
      ...stop,
      name: stop.name.replace(/\s*\[버스정류장\]\s*$/, '').trim(),
      radius: String(getDistanceMeters(center, point) / 1000),
    }
    const existing = byCoordinate.get(key)
    if (!existing) {
      byCoordinate.set(key, place)
    } else if (existing.tagoStop && !place.tagoStop) {
      byCoordinate.set(key, combineBusStop(existing, place))
      matchedTagoStops.add(key)
    }
  }

  const entries = [...byCoordinate]
  for (const [key, tagoStop] of entries) {
    if (!tagoStop.tagoStop || matchedTagoStops.has(key)) continue
    const [latitude, longitude] = key.split(':').map(Number)
    let closestKey: string | undefined
    let closestDistance = 15
    for (const [candidateKey, candidate] of entries) {
      if (candidate.tagoStop || candidate.name !== tagoStop.name || !byCoordinate.has(candidateKey)) continue
      const [candidateLat, candidateLon] = candidateKey.split(':').map(Number)
      const distance = getDistanceMeters({ latitude, longitude }, { latitude: candidateLat, longitude: candidateLon })
      if (distance > closestDistance) continue
      closestKey = candidateKey
      closestDistance = distance
    }
    const closest = closestKey === undefined ? undefined : byCoordinate.get(closestKey)
    if (closestKey !== undefined && closest) {
      byCoordinate.set(key, combineBusStop(tagoStop, closest))
      byCoordinate.delete(closestKey)
    }
  }
  return [...byCoordinate.values()].sort((a, b) => Number(a.radius) - Number(b.radius))
}

// TAGO 정류소 ID로 도착 정보를 조회하고 TMAP pkey와 입구 좌표를 경로에 사용한다.
function combineBusStop(tagoStop: TmapPoiItem, tmapStop: TmapPoiItem): TmapPoiItem {
  return { ...tmapStop, id: tagoStop.id, name: tagoStop.name, tagoStop: tagoStop.tagoStop }
}

// 추천 경로 알려주기 (가까운 순, default)
// 현재 위치에서 가장 가까운 장소 값을 가져옴 --> 여기서 걷는 경로를 통해 polyLine 그리기
// 추가적으로 다른 목적이 더 있다면 해당 장소에서 또 가까운 장소를 추천 --> polyLine 그리기
