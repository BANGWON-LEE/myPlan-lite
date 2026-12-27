import { getBusStopBearing } from '../containers/drawRouteContainer'
import type { NextBusStopRoute } from '@/util/bus/nextBusStop'
import type { TagoStopParams } from '@/util/bus/tago'
import { purposes } from '@/data/constant'
import { PlaceArgType } from '@/types/placeType'
import { useQueries, useQuery } from '@tanstack/react-query'
import { getMyRouteList } from '../containers/RouteMainContainer'
import {
  RoutePoint,
  TmapCoordinate,
  tmapWalkingRouteResponseType,
  WalkDrawArgType,
} from '@/types/routeType'

const apiOrigin = process.env.NEXT_PUBLIC_ROUTE_API_ORIGIN ?? ''

export function usePlaceQuery({
  position,
  queryPurposes,
  queryTime,
}: PlaceArgType) {
  return useQuery({
    queryKey: ['place', position?.coords.latitude, position?.coords.longitude, queryPurposes, queryTime],
    queryFn: () => {
      // 대표 ID마다 검색어 배열을 만들어 선택 순서대로 전달한다.
      const keywordGroups = queryPurposes.map(purpose => {
        const category = purposes.find(({ id }) =>
          Array.isArray(id) ? id[0] === purpose : id === purpose,
        )
        return Array.isArray(category?.id) ? category.id : [purpose]
      })
      return getMyRouteList(position, keywordGroups, queryTime, apiOrigin)
    },
    enabled: !!position && queryPurposes.length > 0,
    staleTime: 1000 * 60 * 5,
    placeholderData: prev => prev,
  })
}

export async function getWalkingArr(
  currentPoint: RoutePoint,
  selectedRoutePoints: RoutePoint[],
  signal?: AbortSignal,
) {
  const path = await getWalkingPathArr(currentPoint, selectedRoutePoints, signal)
  return path
}

async function getWalkingPathArr(
  currentPoint: RoutePoint,
  selectedRoutePoints: RoutePoint[],
  signal?: AbortSignal,
) {
  const response = await fetch(`${apiOrigin}/api/walking`, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
    },

    body: JSON.stringify({
      startPoint: currentPoint,
      routePoints: selectedRoutePoints,
      reqCoordType: 'WGS84GEO',
      resCoordType: 'WGS84GEO',
    }),
  })

  if (!response.ok) {
    throw new Error(`경로를 그리지 못했습니다.`)
  }

  return (await response.json()) as tmapWalkingRouteResponseType
}

export function useWalkQuery({
  selectedRoutePoints,
  getStartPosition,
}: WalkDrawArgType) {

  return useQuery<tmapWalkingRouteResponseType>({
    queryKey: ['walk', selectedRoutePoints, getStartPosition],
    queryFn: async () => {
      return getWalkingArr(getStartPosition, selectedRoutePoints)
    },
    enabled: selectedRoutePoints.length > 0,
    staleTime: 1000 * 60 * 5,
    placeholderData: prev => prev,
  })
}

type BusStopRoadPath = Pick<NextBusStopRoute, 'from' | 'to'> & {
  path?: TmapCoordinate[]
}

async function fetchBusStopRoadPath(
  { x, y, name, tagoStop }: Pick<RoutePoint, 'x' | 'y' | 'name' | 'tagoStop'>,
  signal: AbortSignal,
): Promise<BusStopRoadPath | undefined> {
  let nextStop: BusStopRoadPath | undefined
  try {
    const headers = { 'Content-Type': 'application/json' }
    const next = await fetch(`${apiOrigin}/api/busStopNext`, {
      method: 'POST', headers, signal,
      body: JSON.stringify({ stop: tagoStop, start: { x, y, name } }),
    })
    if (!next.ok) return undefined
    const { from, to } = await next.json() as NextBusStopRoute
    nextStop = { from, to }
    const response = await fetch(`${apiOrigin}/api/busStopPath`, {
      method: 'POST', headers, signal,
      body: JSON.stringify({
        start: { x: from[0], y: from[1] },
        end: { x: to[0], y: to[1] },
      }),
    })
    if (!response.ok) return { from, to }
    const { path } = await response.json() as { path: TmapCoordinate[] }
    return { path, from, to }
  } catch (error) {
    if (signal.aborted) throw error
    return nextStop
  }
}

// 선택한 정류장 자체의 다음 정류소와 도로 구간으로 진행 방면을 계산한다.
export function useBusStopBearings(points: RoutePoint[]) {
  return useQueries({
    queries: points.map(point => ({
      queryKey: ['bus-stop-next-stop-bearing', point.x, point.y, point.name, point.tagoStop],
      enabled: point.category === 'busStop',
      staleTime: 5 * 60_000,
      retry: false,
      queryFn: async ({ signal }) => {
        const route = await fetchBusStopRoadPath(point, signal)
        return route ? getBusStopBearing(route.path, route) ?? null : null
      },
    })),
    combine: results => results.map(result => result.data ?? null),
  })
}

// 정류소 ID가 없는 기존 장소 데이터를 좌표로 TAGO 정류소에 연결한다.
export function useBusStop(
  latitude: string | undefined,
  longitude: string | undefined,
  enabled: boolean,
) {
  return useQuery<TagoStopParams | null>({
    queryKey: ['bus-stop-by-coordinates', latitude, longitude],
    enabled: enabled && !!latitude && !!longitude,
    staleTime: query => query.state.data ? 60 * 60_000 : 30_000,
    gcTime: 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const search = new URLSearchParams({ gpsLati: latitude ?? '', gpsLong: longitude ?? '' })
      const response = await fetch(`${apiOrigin}/api/busStop?${search}`, { signal })
      if (response.status === 404) return null
      if (!response.ok) throw new Error('정류소 정보를 불러오지 못했습니다.')
      return response.json()
    },
  })
}

type BusArrivalResult = {
  arrivals: { route: string; seconds: number }[]
}

// 카드에서 선택한 정류소의 도시 코드와 ID로 도착 예정 정보를 조회한다.
export function useBusArrivals(
  stop: TagoStopParams | null | undefined,
  enabled: boolean,
) {
  return useQuery<BusArrivalResult | null>({
    queryKey: ['bus-arrivals', stop?.cityCode, stop?.nodeid],
    enabled: enabled && !!stop,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const search = new URLSearchParams({ cityCode: stop?.cityCode ?? '', nodeid: stop?.nodeid ?? '' })
      const timeout = AbortSignal.timeout(10_000)
      try {
        const response = await fetch(`${apiOrigin}/api/busArrivals?${search}`, {
          signal: AbortSignal.any([signal, timeout]),
        })
        if (response.status === 404) return null
        if (response.status === 504) return { arrivals: [] }
        if (!response.ok) throw new Error('버스 도착 정보를 불러오지 못했습니다.')
        return response.json()
      } catch (error) {
        if (timeout.aborted && !signal.aborted) return { arrivals: [] }
        throw error
      }
    },
  })
}
