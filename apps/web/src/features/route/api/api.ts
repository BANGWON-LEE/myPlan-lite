import axios from 'axios'
import { getBusStopBearing, getRoutePointFromPlace } from '../containers/drawRouteContainer'
import type { NextBusStopRoute } from '@/util/bus/nextBusStop'
import { normalizeBusStopName, type TagoStopParams } from '@/util/bus/tago'
import { purposes } from '@/data/constant'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import { PlaceArgType, TmapPoiItem } from '@/types/placeType'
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

async function getNextBusStop(
  { x, y, tagoStop }: Pick<RoutePoint, 'x' | 'y' | 'tagoStop'>,
  signal: AbortSignal,
) {
  try {
    const { data } = await axios.post<NextBusStopRoute>(
      `${apiOrigin}/api/busStopNext`,
      { stop: tagoStop, start: { x, y } },
      { signal },
    )
    return data
  } catch (error) {
    if (signal.aborted) throw error
    return undefined
  }
}

async function matchNextBusStop(nextStop: NextBusStopRoute | undefined, signal: AbortSignal) {
  if (!nextStop?.nextName) return undefined
  try {
    const { data } = await axios.get<{ destination: TmapCoordinate }>(
      `${apiOrigin}/api/busStopTmapMatch`,
      { params: { x: nextStop.to[0], y: nextStop.to[1], name: nextStop.nextName }, signal },
    )
    return data.destination
  } catch (error) {
    if (signal.aborted) throw error
    return undefined
  }
}

async function getTmapBearing(from: TmapCoordinate, to: TmapCoordinate, signal: AbortSignal) {
  try {
    const { data } = await axios.post<{ path: TmapCoordinate[]; source?: 'transit' }>(
      `${apiOrigin}/api/busStopPath`,
      {
        start: { x: from[0], y: from[1] },
        end: { x: to[0], y: to[1] },
      },
      { signal },
    )
    return data.source === 'transit'
      ? getBusStopBearing(data.path)
      : getBusStopBearing(data.path, { from, to })
  } catch (error) {
    if (signal.aborted) throw error
    return getBusStopBearing(undefined, { from, to })
  }
}

export async function getBusStopDirection(
  stop: Pick<RoutePoint, 'x' | 'y' | 'tagoStop'>,
  signal: AbortSignal,
  oppositeStop?: RoutePoint,
): Promise<number | null> {
  const nextStop = await getNextBusStop(stop, signal)
  const destination = await matchNextBusStop(nextStop, signal)
  const from: TmapCoordinate = nextStop?.from ?? [stop.x, stop.y]
  if (destination) {
    const bearing = await getTmapBearing(from, destination, signal)
    if (bearing !== undefined) return bearing
  }

  if (oppositeStop) {
    const oppositeNext = await getNextBusStop(oppositeStop, signal)
    const oppositeDestination = await matchNextBusStop(oppositeNext, signal)
    if (oppositeNext && oppositeDestination) {
      const bearing = await getTmapBearing(oppositeNext.from, oppositeDestination, signal)
      if (bearing !== undefined) return (bearing + 180) % 360
    }
  }

  // 다음 정류소 좌표가 있으면 그 주변에서 진행 방향을 잡을 장소를 찾는다.
  const [x, y] = nextStop?.to ?? from
  try {
    const { data } = await axios.get<{ destination: TmapCoordinate }>(
      `${apiOrigin}/api/busStopNearbyPlace`, { params: { x, y }, signal },
    )
    return await getTmapBearing(from, data.destination, signal) ?? null
  } catch (error) {
    if (signal.aborted) throw error
    return null
  }
}

function findOppositeBusStop(point: RoutePoint, stops: TmapPoiItem[]) {
  const name = normalizeBusStopName(point.name)
  let closest: RoutePoint | undefined
  let closestDistance = 100
  for (const stop of stops) {
    if (!stop.tagoStop || normalizeBusStopName(stop.name) !== name) continue
    if (stop.tagoStop.nodeid === point.tagoStop?.nodeid && stop.tagoStop.cityCode === point.tagoStop?.cityCode) continue
    const candidate = getRoutePointFromPlace(stop)
    if (!candidate) continue
    const distance = getDistanceMeters(
      { latitude: point.y, longitude: point.x },
      { latitude: candidate.y, longitude: candidate.x },
    )
    if (distance < 5 || distance > closestDistance) continue
    closest = { ...candidate, tagoStop: stop.tagoStop }
    closestDistance = distance
  }
  return closest
}

export function useBusStopBearings(
  points: RoutePoint[],
  tagoStop: RoutePoint['tagoStop'],
  stops: TmapPoiItem[],
) {
  return useQueries({
    queries: (tagoStop ? points : []).map(point => {
      const selectedStop = { ...point, tagoStop }
      const oppositeStop = point.category === 'busStop' ? findOppositeBusStop(selectedStop, stops) : undefined
      return {
        queryKey: ['bus-stop-direction', selectedStop, oppositeStop],
        enabled: point.category === 'busStop',
        staleTime: 5 * 60_000,
        retry: false,
        queryFn: ({ signal }: { signal: AbortSignal }) => getBusStopDirection(selectedStop, signal, oppositeStop),
      }
    }),
    combine: results => results.map(result => ({
      bearing: result.data ?? undefined,
      isLoading: result.isLoading,
    })),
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
