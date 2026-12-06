import { purposes } from '@/data/constant'
import { PlaceArgType } from '@/types/placeType'
import { useQuery } from '@tanstack/react-query'
import { getMyRouteList } from '../containers/RouteMainContainer'
import {
  RoutePoint,
  tmapWalkingRouteResponseType,
  WalkQueryType,
} from '@/types/routeType'

export function usePlaceQuery({
  position,
  queryPurposes,
  queryTime,
}: PlaceArgType) {
  return useQuery({
    queryKey: ['place', position, queryPurposes, queryTime],
    queryFn: () => {
      // 대표 ID마다 검색어 배열을 만들어 선택 순서대로 전달한다.
      const keywordGroups = queryPurposes.map(purpose => {
        const category = purposes.find(({ id }) =>
          Array.isArray(id) ? id[0] === purpose : id === purpose,
        )
        return Array.isArray(category?.id) ? category.id : [purpose]
      })
      return getMyRouteList(position, keywordGroups, queryTime)
    },
    enabled: !!position && queryPurposes.length > 0,
    staleTime: 1000 * 60 * 5,
    placeholderData: prev => prev,
  })
}

export async function getWalkingArr(
  currentPoint: RoutePoint,
  selectedRoutePoints: RoutePoint[],
) {
  const path = await getWalkingPathArr(currentPoint, selectedRoutePoints)
  return path
}

async function getWalkingPathArr(
  currentPoint: RoutePoint,
  selectedRoutePoints: RoutePoint[],
) {
  const response = await fetch('/api/walking', {
    method: 'POST',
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
  routeList,
  isStartPositionChanged,
}: WalkQueryType) {
  const enabledResult =
    Object.values(routeList).some(list => list.length > 1) ||
    isStartPositionChanged

  return useQuery<tmapWalkingRouteResponseType>({
    queryKey: ['walk', selectedRoutePoints, getStartPosition],
    queryFn: async () => {
      return getWalkingArr(getStartPosition, selectedRoutePoints)
    },
    enabled: enabledResult,
    staleTime: 1000 * 60 * 5,
    placeholderData: prev => prev,
  })
}
