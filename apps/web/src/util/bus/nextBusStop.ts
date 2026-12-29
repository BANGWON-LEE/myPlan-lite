import type { TmapCoordinate } from '@/types/routeType'
import { getNextGbisStop } from './gbis'
import { fetchNearbyTagoPlaces, getBusStopCoordinates, getTagoItems, type TagoStopParams } from './tago'

type BusRouteStop = {
  nodeid: string
  nodeord: number | string
  gpslati?: number | string
  gpslong?: number | string
  nodenm?: string
  nodeno?: string | number
}

export function readBusStopPoint(x: unknown, y: unknown): TmapCoordinate | undefined {
  const coordinates = getBusStopCoordinates({
    gpsLong: typeof x === 'number' || typeof x === 'string' ? String(x) : undefined,
    gpsLati: typeof y === 'number' || typeof y === 'string' ? String(y) : undefined,
  })
  return coordinates ? [Number(coordinates.gpsLong), Number(coordinates.gpsLati)] : undefined
}

async function getNextTagoStop(
  serviceKey: string,
  { cityCode, nodeid }: TagoStopParams,
  signal: AbortSignal,
) {
  const routes = await getTagoItems<{ routeid: string; routeno: string | number }>(
    'BusSttnInfoInqireService/getSttnThrghRouteList', serviceKey,
    { cityCode, nodeid, numOfRows: '20' }, signal,
  )

  // 노선 선택 UI가 없으므로 번호순으로 경유 노선 중 다음 정류장이 있는 노선을 찾는다.
  routes.sort((a, b) => String(a.routeno).localeCompare(String(b.routeno), 'ko', { numeric: true }))
  for (const route of routes) {
    if (!route.routeid) continue
    const stops = await getTagoItems<BusRouteStop>(
      'BusRouteInfoInqireService/getRouteAcctoThrghSttnList', serviceKey,
      { cityCode, routeId: route.routeid, numOfRows: '1000' }, signal,
    )
    const boardingStops = stops.filter(stop => !stop.nodenm?.includes('(미정차)'))
      .sort((a, b) => Number(a.nodeord) - Number(b.nodeord))
    for (const [index, stop] of boardingStops.entries()) {
      const next = boardingStops[index + 1]
      if (stop.nodeid !== nodeid || !next || next.nodeid === nodeid) continue
      const from = readBusStopPoint(stop.gpslong, stop.gpslati)
      const to = readBusStopPoint(next.gpslong, next.gpslati)
      if (from && to) return {
        from, to, nextName: next.nodenm,
        nextNodeId: next.nodeid, nextStopNumber: next.nodeno,
        routeId: route.routeid, routeNumber: route.routeno,
      }
    }
  }
}

// TAGO ID가 없으면 거리순으로 정렬된 주변 정류소 중 가장 가까운 항목을 사용한다.
async function findNearestTagoStop(serviceKey: string, point: TmapCoordinate, signal?: AbortSignal) {
  const stops = await fetchNearbyTagoPlaces(serviceKey, {
    gpsLati: String(point[1]), gpsLong: String(point[0]),
  }, 18, 1, signal)
  return stops.find(stop => stop.tagoStop)?.tagoStop
}

export type NextBusStopRoute = {
  from: TmapCoordinate
  to: TmapCoordinate
  nextName?: string
  nextNodeId?: string
  nextStopNumber?: string | number
  routeId?: string
  routeNumber?: string | number
}

// 공공데이터 API의 정류소·노선 ID를 이용해 실제 다음 정차 지점을 찾는다.
export async function findNextBusStop(input: {
  ids?: TagoStopParams | null
  start?: TmapCoordinate
  stopNumber?: string
}, signal?: AbortSignal): Promise<NextBusStopRoute | undefined> {
  const serviceKey = process.env.TAGO_SERVICE_KEY?.trim()
  const gbisKey = process.env.GBIS_SERVICE_KEY?.trim()
  let stopNumber = input.stopNumber
  let tagoError: unknown
  if (serviceKey) {
    try {
      const matched = !input.ids && input.start
        ? await findNearestTagoStop(serviceKey, input.start, signal)
        : undefined
      const stop = input.ids ?? matched
      stopNumber ||= matched?.stopNumber
      signal?.throwIfAborted()
      const route = stop && await getNextTagoStop(serviceKey, stop, signal ?? AbortSignal.timeout(5000))
      if (route) return route
    } catch (error) {
      tagoError = error
    }
  }

  signal?.throwIfAborted()
  if (gbisKey && input.start && stopNumber && /^\d{1,8}$/.test(stopNumber)) {
    const route = await getNextGbisStop(gbisKey, stopNumber, input.start, signal ?? AbortSignal.timeout(5000))
    if (route) return route
  }
  if (tagoError) throw tagoError
}
