import type { PlaceApiDataType, TmapPoiItem } from '@/types/placeType'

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

export function mergePlaceResponses(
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
