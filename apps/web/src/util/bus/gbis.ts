import { getDistanceMeters } from '@/util/location/calibration/geo'
import type { TmapCoordinate } from '@/types/routeType'
import axios from 'axios'

type GbisStation = {
  stationId: number | string
  stationName: string
  mobileNo: number | string
  stationSeq: number | string
  x: number
  y: number
}

type GbisRoute = { routeId: number | string; routeName: string; staOrder: number | string }

async function getGbisItems<T>(
  operation: string, list: string, serviceKey: string,
  params: Record<string, string>, signal: AbortSignal,
) {
  const { data } = await axios.get<{
    response?: { msgHeader?: { resultCode?: number | string }; msgBody?: Record<string, T | T[]> }
  }>(`https://apis.data.go.kr/6410000/${operation}`, {
    params: { ...params, serviceKey, format: 'json' }, signal,
  })
  const response = data.response
  if (String(response?.msgHeader?.resultCode) === '4') return []
  if (String(response?.msgHeader?.resultCode) !== '0') throw new Error('GBIS returned an error')
  const items = response?.msgBody?.[list]
  return Array.isArray(items) ? items : items ? [items] : []
}

// 정류소 번호와 위치로 경기버스 정류소를 찾고, 경유 노선의 정차 순서로 다음 정류소를 고른다.
export async function getNextGbisStop(
  serviceKey: string, stopNumber: string, from: TmapCoordinate, signal: AbortSignal,
) {
  const stations = await getGbisItems<GbisStation>(
    'busstationservice/v2/getBusStationListv2', 'busStationList', serviceKey, { keyword: stopNumber }, signal,
  )
  const center = { latitude: from[1], longitude: from[0] }
  const station = stations.filter(item => String(item.mobileNo) === stopNumber)
    .map(item => ({ item, distance: getDistanceMeters(center, { latitude: Number(item.y), longitude: Number(item.x) }) }))
    .filter(({ distance }) => distance <= 50)
    .sort((a, b) => a.distance - b.distance)[0]?.item
  if (!station) return undefined

  const routes = await getGbisItems<GbisRoute>(
    'busstationservice/v2/getBusStationViaRouteListv2', 'busRouteList',
    serviceKey, { stationId: String(station.stationId) }, signal,
  )
  routes.sort((a, b) => String(a.routeName).localeCompare(String(b.routeName), 'ko', { numeric: true }))
  for (const route of routes) {
    if (!route.routeId) continue
    const stops = await getGbisItems<GbisStation>(
      'busrouteservice/v2/getBusRouteStationListv2', 'busRouteStationList',
      serviceKey, { routeId: String(route.routeId) }, signal,
    )
    stops.sort((a, b) => Number(a.stationSeq) - Number(b.stationSeq))
    const index = stops.findIndex(stop => String(stop.stationId) === String(station.stationId)
      && Number(stop.stationSeq) === Number(route.staOrder))
    if (index < 0) continue
    const next = stops[index + 1]
    const x = Number(next?.x)
    const y = Number(next?.y)
    if (next && Math.abs(x) <= 180 && Math.abs(y) <= 90) {
      return { from, to: [x, y] as TmapCoordinate, nextName: next.stationName }
    }
  }
}
