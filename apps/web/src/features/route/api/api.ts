import axios from 'axios'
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
    queryKey: [
      'place',
      position?.coords.latitude,
      position?.coords.longitude,
      queryPurposes,
      queryTime,
    ],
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
  const path = await getWalkingPathArr(
    currentPoint,
    selectedRoutePoints,
    signal,
  )
  return path
}

async function getWalkingPathArr(
  currentPoint: RoutePoint,
  selectedRoutePoints: RoutePoint[],
  signal?: AbortSignal,
) {
  const response = await axios.post<tmapWalkingRouteResponseType>(
    `${apiOrigin}/api/walking`,
    {
      startPoint: currentPoint,
      routePoints: selectedRoutePoints,
      reqCoordType: 'WGS84GEO',
      resCoordType: 'WGS84GEO',
    },
    { signal, validateStatus: () => true },
  )
  if (response.status < 200 || response.status >= 300) {
    throw new Error('경로를 그리지 못했습니다.')
  }
  return response.data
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

// TAGO 좌표로 TMAP 정류소를 먼저 확인하고, 없으면 같은 좌표 주변의 첫 장소를 조회한다.
async function getBusStopDestination(
  { to, nextName }: NextBusStopRoute,
  signal: AbortSignal,
): Promise<TmapCoordinate> {
  const params = { x: to[0], y: to[1] }
  if (nextName) {
    try {
      const { data } = await axios.get<{ destination: TmapCoordinate }>(
        `${apiOrigin}/api/busStopTmapMatch`,
        { params: { ...params, name: nextName }, signal },
      )
      return data.destination
    } catch (error) {
      if (signal.aborted) throw error
    }
  }

  let nearbyPlace: { destination: TmapCoordinate; name: string }
  try {
    const { data } = await axios.get<typeof nearbyPlace>(
      `${apiOrigin}/api/busStopNearbyPlace`,
      { params, signal },
    )
    nearbyPlace = data
  } catch (error) {
    if (signal.aborted) throw error
    return to
  }

  // 주변 검색에서 찾은 장소를 같은 이름·좌표로 다시 확인한다.
  if (!nearbyPlace.name?.trim()) return nearbyPlace.destination
  try {
    const [x, y] = nearbyPlace.destination
    const { data } = await axios.get<{ destination: TmapCoordinate }>(
      `${apiOrigin}/api/busStopTmapMatch`,
      { params: { x, y, name: nearbyPlace.name, type: 'place' }, signal },
    )
    return data.destination
  } catch (error) {
    if (signal.aborted) throw error
    return nearbyPlace.destination
  }
}

export async function getBusStopDirection(
  { x, y, tagoStop }: Pick<RoutePoint, 'x' | 'y' | 'tagoStop'>,
  signal: AbortSignal,
): Promise<number | null> {
  let nextStop: NextBusStopRoute
  try {
    const { data } = await axios.post<NextBusStopRoute>(
      `${apiOrigin}/api/busStopNext`,
      { stop: tagoStop, start: { x, y } },
      { signal },
    )
    nextStop = data
  } catch (error) {
    if (signal.aborted) throw error
    return null
  }

  const { from } = nextStop
  const to = await getBusStopDestination(nextStop, signal)
  try {
    const { data } = await axios.post<{ path: TmapCoordinate[] }>(
      `${apiOrigin}/api/busStopPath`,
      {
        start: { x: from[0], y: from[1] },
        end: { x: to[0], y: to[1] },
      },
      { signal },
    )
    return getBusStopBearing(data.path, { from, to }) ?? null
  } catch (error) {
    if (signal.aborted) throw error
    return getBusStopBearing(undefined, { from, to }) ?? null
  }
}

export function useBusStopBearings(points: RoutePoint[], tagoStop?: RoutePoint['tagoStop']) {
  return useQueries({
    queries: (tagoStop ? points : []).map(point => ({
      queryKey: [
        'bus-stop-direction-by-matched-place',
        point.x,
        point.y,
        point.name,
        tagoStop,
      ],
      enabled: point.category === 'busStop',
      staleTime: 5 * 60_000,
      retry: false,
      queryFn: ({ signal }) => getBusStopDirection({ ...point, tagoStop }, signal),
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
    staleTime: query => (query.state.data ? 60 * 60_000 : 30_000),
    gcTime: 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const response = await axios.get<TagoStopParams>(`${apiOrigin}/api/busStop`, {
        params: { gpsLati: latitude, gpsLong: longitude },
        signal,
        validateStatus: () => true,
      })
      if (response.status === 404) return null
      if (response.status < 200 || response.status >= 300) {
        throw new Error('정류소 정보를 불러오지 못했습니다.')
      }
      return response.data
    },
  })
}

type BusArrivalResult = {
  arrivals: { route: string; seconds: number }[]
  timedOut?: true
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
      const timeout = AbortSignal.timeout(10_000)
      try {
        const response = await axios.get<BusArrivalResult>(`${apiOrigin}/api/busArrivals`, {
          params: { cityCode: stop?.cityCode, nodeid: stop?.nodeid },
          signal: AbortSignal.any([signal, timeout]),
          validateStatus: () => true,
        })
        if (response.status === 404) return null
        if (response.status === 504) return { arrivals: [], timedOut: true }
        if (response.status < 200 || response.status >= 300) {
          throw new Error('버스 도착 정보를 불러오지 못했습니다.')
        }
        return response.data
      } catch (error) {
        if (timeout.aborted && !signal.aborted) return { arrivals: [], timedOut: true }
        throw error
      }
    },
  })
}
