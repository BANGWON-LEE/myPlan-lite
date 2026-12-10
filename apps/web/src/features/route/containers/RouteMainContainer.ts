import { PlaceApiDataType, TmapPoiItem } from '@/types/placeType'
import axios from 'axios'

function removeDuplicatePlaces(places: TmapPoiItem[]) {
  const uniquePlaces = new Map<string, TmapPoiItem>()
  for (const place of places) {
    if (!uniquePlaces.has(place.id)) uniquePlaces.set(place.id, place)
  }
  return [...uniquePlaces.values()]
}

function sortPlacesByDistance(places: TmapPoiItem[]) {
  return [...places].sort((a, b) => Number(a.radius) - Number(b.radius))
}

function mergePlaceResponses(
  responses: PlaceApiDataType[],
  isParkingSearch: boolean,
): TmapPoiItem[] {
  const allPlaces = responses.flatMap(
    ({ data }) => data.searchPoiInfo?.pois?.poi ?? [],
  )
  const places = isParkingSearch
    ? allPlaces.filter(place => place.middleBizName === '자동차시설')
    : allPlaces
  if (responses.length === 1) return places
  return sortPlacesByDistance(removeDuplicatePlaces(places))
}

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
