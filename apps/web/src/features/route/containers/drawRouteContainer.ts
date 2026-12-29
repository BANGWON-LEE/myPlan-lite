import {
  ORDERED_MARKER_COLORS,
  ORDERED_ROUTE_COLORS,
  PURPOSE_TO_CATEGORY_KEY,
} from '@/data/constant'
import {
  renderMyMarker,
  renderRouteMarker,
} from '@/features/route/components/RouteMarker'
import { TmapPoiItem } from '@/types/placeType'
import { RoutePoint, TmapCoordinate } from '@/types/routeType'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import { ROUTE_MAP_ZOOM } from '@/util/map/mapFunctions'

export function getOrderedRouteColor(index: number) {
  return ORDERED_ROUTE_COLORS[index] ?? ORDERED_ROUTE_COLORS.at(-1) ?? '#1d4ed8'
  //at(-1)은 배열의 마지막 요소를 반환하는 방법, 기존에 [arr.length-1]로 했던 것을 더 간결하게 표현
}

function getOrderedMarkerColor(index: number) {
  return (
    ORDERED_MARKER_COLORS[index] ??
    ORDERED_MARKER_COLORS.at(-1) ??
    'bg-blue-500'
  )
  //at(-1)은 배열의 마지막 요소를 반환하는 방법, 기존에 [arr.length-1]로 했던 것을 더 간결하게 표현
}

export function drawPolyline(
  map: naver.maps.Map,
  path: [number, number][],
  color: string,
) {
  const polylinePath = path.map(([x, y]) => new naver.maps.LatLng(y, x))

  return new naver.maps.Polyline({
    path: polylinePath,
    strokeColor: color,
    strokeWeight: 6,
    strokeOpacity: 0.9,
    map,
  })
}

// 경로 지점에 마커를 만들고, 정류장 방위각이 있으면 아이콘에 전달한다.
export function getDrawRouteMarker(
  map: naver.maps.Map,
  point: RoutePoint,
  title: string,
  order?: number,
  busStopDirection?: { bearing?: number; isLoading: boolean },
) {
  const markerColor = getOrderedMarkerColor(order! - 1)

  return new naver.maps.Marker({
    position: new naver.maps.LatLng(point.y, point.x),
    map,
    title,
    icon: {
      content: renderRouteMarker({
        index: order,
        color: markerColor,
        busStopBearing: busStopDirection?.bearing,
        isBusStopDirectionLoading: busStopDirection?.isLoading,
      }),
      anchor: new naver.maps.Point(15, 15),
    },
  })
}

export function getDrawMyMarker(
  map: naver.maps.Map,
  point: RoutePoint,
  title: string,
) {
  return new naver.maps.Marker({
    position: new naver.maps.LatLng(point.y, point.x),
    map,
    title,
    icon: {
      content: renderMyMarker(),
      anchor: new naver.maps.Point(12, 12),
    },
  })
}

export function createRouteMap(startPoint: RoutePoint) {
  const map = new naver.maps.Map('map', {
    center: new naver.maps.LatLng(startPoint.y, startPoint.x),
    zoom: ROUTE_MAP_ZOOM,
    mapTypeId: naver.maps.MapTypeId.NORMAL,
  })

  return map
}

// export async function drawRouteByPoints({
//   map,
//   selectedRoutePoints,
//   getStartPosition,
// }: WalkArgType) {
//   let currentPoint = getStartPosition()
//   // const walkingPath = await getWalkingArr(selectedRoutePoints, currentPoint)
//   const polylineArr = [] as naver.maps.Polyline[]
//   const lineMarkersArr = [] as naver.maps.Marker[]

//   for (const [index, goalPoint] of selectedRoutePoints.entries()) {
//     const polyline = drawPolyline(
//       map,
//       walkingPath.path[index],
//       getOrderedRouteColor(index),
//     )
//     polylineArr.push(polyline)

//     const marker = getDrawRouteMarker(
//       map,
//       goalPoint,
//       `${index + 1}. ${goalPoint.name}`,
//       index + 1,
//     )
//     lineMarkersArr.push(marker)
//     currentPoint = goalPoint
//   }

//   // return walkingPath
//   return { polylines: polylineArr, markers: lineMarkersArr }
// }

// 장소 응답의 위도·경도 문자열을 범위 확인 후 지도에 쓸 숫자로 변환한다.
function readPoiCoordinates(longitude?: string, latitude?: string) {
  if (!longitude?.trim() || !latitude?.trim()) return null
  const x = Number(longitude)
  const y = Number(latitude)
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 180 || Math.abs(y) > 90) return null
  return { x, y }
}

function bearingBetween(start: TmapCoordinate, end: TmapCoordinate) {
  const east = (end[0] - start[0]) * Math.cos(start[1] * Math.PI / 180)
  const north = end[1] - start[1]
  if (east === 0 && north === 0) return undefined
  return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360
}

function bearingDifference(first: number, second: number) {
  return Math.abs((first - second + 540) % 360 - 180)
}

// 출발부 좌표를 이어 방향을 구하되, 급하게 꺾인 지점 이후의 좌표는 제외한다.
function getInitialRoadBearing(path: TmapCoordinate[]) {
  const start = path[0]
  if (!start) return undefined

  let previous = start
  let initialBearing: number | undefined
  for (const point of path.slice(1, 4)) {
    const distance = getDistanceMeters(
      { latitude: previous[1], longitude: previous[0] },
      { latitude: point[1], longitude: point[0] },
    )
    if (distance < 2) continue

    const bearing = bearingBetween(previous, point)
    if (bearing === undefined) continue
    initialBearing ??= bearing
    if (bearingDifference(initialBearing, bearing) > 45) break
    previous = point
  }
  return bearingBetween(start, previous)
}

// 도로 축이 다음 정류소의 반대쪽을 향하면 축을 뒤집어 진행 방면을 맞춘다.
export function getBusStopBearing(
  path?: TmapCoordinate[],
  nextStop?: { from: TmapCoordinate; to: TmapCoordinate },
) {
  const target = nextStop && bearingBetween(nextStop.from, nextStop.to)
  const road = path && getInitialRoadBearing(path)
  if (road === undefined) return target
  if (target === undefined) return road

  return bearingDifference(road, target) > 90 ? (road + 180) % 360 : road
}

export function getRoutePointFromPlace(
  place: Pick<TmapPoiItem, 'pnsLon' | 'pnsLat' | 'frontLon' | 'frontLat' | 'name'>,
): RoutePoint | null {
  const coordinates = [
    [place.pnsLon, place.pnsLat],
    [place.frontLon, place.frontLat],
  ]
  for (const [longitude, latitude] of coordinates) {
    const point = readPoiCoordinates(longitude, latitude)
    if (point) return { ...point, name: place.name }
  }
  return null
}

// 카드에서 선택한 인덱스로 경로 지점을 고르고 버스 정류장에 방향 계산용 정보를 붙인다.
export function getSelectedRoutePoints(
  purposes: string[],
  routeList: Record<string, TmapPoiItem[]>,
  routePlaceIndexes: Record<string, number>,
) {
  return purposes
    .map(purpose => {
      const categoryKey = PURPOSE_TO_CATEGORY_KEY[purpose]
      if (!categoryKey) return null

      const selectedIndex = routePlaceIndexes[categoryKey] ?? 0
      const selectedPlace = routeList[categoryKey]?.[selectedIndex]

      if (!selectedPlace) return null
      const point = getRoutePointFromPlace(selectedPlace)
      if (!point) return null

      if (categoryKey !== 'busStop') return { ...point, category: categoryKey }

      return {
        ...point,
        category: categoryKey,
        tagoStop: selectedPlace.tagoStop,
      }
    })
    .filter(point => point !== null)
}

// 현재 위치를 시작점으로 지도와 출발 마커를 만든 뒤,
// 이미 선택된 장소 목록(routePoints)을 전달받은 순서대로 연결해 경로를 그린다.
export async function getInitialMapPosition(routePoints: RoutePoint[]) {
  if (routePoints.length === 0) return

  const map = createRouteMap(routePoints[0])
  return map
}
