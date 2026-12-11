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
import { RoutePoint, WalkArgType } from '@/types/routeType'
import { ROUTE_MAP_ZOOM } from '@/util/map/mapFunctions'
import { getWalkingArr, useWalkQuery } from '../api/api'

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

export function getDrawRouteMarker(
  map: naver.maps.Map,
  point: RoutePoint,
  title: string,
  order?: number,
) {
  const markerColor = getOrderedMarkerColor(order! - 1)

  return new naver.maps.Marker({
    position: new naver.maps.LatLng(point.y, point.x),
    map,
    title,
    icon: {
      content: renderRouteMarker({ index: order, color: markerColor }),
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

export function getRoutePointFromPlace(
  place: Pick<TmapPoiItem, 'pnsLon' | 'pnsLat' | 'frontLon' | 'frontLat' | 'name'>,
): RoutePoint | null {
  const coordinates = [
    [place.pnsLon, place.pnsLat],
    [place.frontLon, place.frontLat],
  ]
  for (const [longitude, latitude] of coordinates) {
    if (!longitude?.trim() || !latitude?.trim()) continue
    const x = Number(longitude)
    const y = Number(latitude)
    if (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 180 && Math.abs(y) <= 90) {
      return { x, y, name: place.name }
    }
  }
  return null
}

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

      const point = selectedPlace && getRoutePointFromPlace(selectedPlace)
      return point ? { ...point, category: categoryKey } : null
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
