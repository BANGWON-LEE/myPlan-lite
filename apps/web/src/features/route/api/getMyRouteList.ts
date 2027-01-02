import type { PlaceApiDataType, TmapPoiItem } from '@/types/placeType'
import axios from 'axios'

import { mergePlaceResponses } from '../containers/placeContainer'

export async function getMyRouteList(
  position: { coords: Pick<GeolocationCoordinates, 'latitude' | 'longitude'> } | null,
  keywordGroups: string[][],
  queryTime: string,
  apiOrigin = '',
): Promise<TmapPoiItem[][]> {
  const latitude = position?.coords.latitude
  const longitude = position?.coords.longitude

  // 선택한 카테고리 순서대로 장소 배열을 하나씩 반환한다.
  return Promise.all(
    keywordGroups.map(async keywords => {
      // /api/searchLoc는 요청당 키워드 하나를 받으므로 키워드별로 병렬 호출한다.
      const responses = await Promise.all(
        keywords.map(keyword =>
          axios.get<PlaceApiDataType['data']>(`${apiOrigin}/api/searchLoc`, {
            params: { latitude, longitude, purpose: keyword, time: queryTime },
          }),
        ),
      )
      const isParkingSearch = keywords.some(
        keyword => keyword === '주차장' || keyword === '공영주차장',
      )
      return mergePlaceResponses(responses, isParkingSearch)
    }),
  )
}

export function isPlaceSearchServerError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  const status = error.response?.status
  return status !== undefined && status >= 500 && status < 600
}
