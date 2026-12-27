import { AVERAGE_WALKING_SPEED_METERS_PER_SECOND } from '@/data/constant'
import { TmapPoiItem } from '@/types/placeType'

export function getHourTimeMinTimeFormat(distanceMeter: number): {
  hours: number
  minutes: number
} {
  const totalSeconds = Math.ceil(
    distanceMeter / AVERAGE_WALKING_SPEED_METERS_PER_SECOND,
  )
  const totalMinutes = Math.ceil(totalSeconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  return { hours, minutes }
}

export function convertGetKm(meter: number): number {
  return Math.round(meter / 1000)
}

export function filterPlaceList(places: TmapPoiItem[], purpose?: string) {
  if (purpose === '버스정류장') return places
  return places.filter(place => {
    return (
      (purpose === '공영주차장' || !place.name.includes('공영주차장')) &&
      !place.name.includes('정문') &&
      !place.name.includes('후문') &&
      (!place.name.includes('화장실') || !place.name.includes('은행')) &&
      !place.middleBizName?.includes('식당')
    )
  })
}

// 장소 데이터 중, 불필요한 데이터를 필터링 처리하는 함수
export function filterApiData(
  placeGroups: TmapPoiItem[][],
  purposes: string[],
): TmapPoiItem[][] {
  return placeGroups.map((places, index) =>
    filterPlaceList(places, purposes[index]),
  )
}

export function formatResult(
  purposesArr: string[],
  filterApiArr: TmapPoiItem[][],
) {
  const formatResult = purposesArr.reduce(
    (acc, purpose, idx) => {
      acc[purpose] = filterApiArr[idx] // 각 purpose 키에 맞게 응답 매핑

      return acc
    },
    {} as Record<string, TmapPoiItem[]>,
  )

  return formatResult
}

export function formatStringToArray(str: string) {
  return str.split(',')
}

export function addValueByCategory(
  listArr: Record<string, TmapPoiItem[]>,
  placeArr: Record<string, TmapPoiItem[]>,
) {
  Object.keys(placeArr).forEach(cateName => {
    switch (cateName) {
      case '은행':
        return (listArr.bank = placeArr[cateName])
      case '병원':
        return (listArr.hospital = placeArr[cateName])
      case '약국':
        return (listArr.pharmacy = placeArr[cateName])
      case '편의점':
        return (listArr.shopping = placeArr[cateName])
      case '공영주차장':
        return (listArr.parking = placeArr[cateName])
      case '화장실':
        return (listArr.toilet = placeArr[cateName])
      case '버스정류장':
        return (listArr.busStop = placeArr[cateName])
      case '지하철역':
        return (listArr.subwayStation = placeArr[cateName])
      case '식당':
        return (listArr.restaurant = placeArr[cateName])
      case '카페':
        return (listArr.cafe = placeArr[cateName])
      default:
        return
    }
  })
}
