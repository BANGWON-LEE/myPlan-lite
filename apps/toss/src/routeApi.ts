import { Accuracy, Device } from '@apps-in-toss/web-framework'
import { purposes } from '@/data/constant'
import { getMyRouteList } from '@/features/route/containers/RouteMainContainer'
import { filterPlaceList } from '@/util/common/common'
import type { RoutePoint, tmapWalkingRouteResponseType } from '@/types/routeType'
import type { SharedRouteGeometry, SharedRouteStop } from '@/features/route/share/sharedRoute'

const apiOrigin = (import.meta.env.VITE_ROUTE_API_ORIGIN ?? '').replace(/\/$/, '')

export class LocationPermissionDenied extends Error {}

export async function getStartPoint(): Promise<RoutePoint> {
  if (import.meta.env.DEV && !import.meta.env.VITE_TOSS_NATIVE) {
    const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 })
    })
    return { x: coords.longitude, y: coords.latitude, name: '출발 위치' }
  }
  const permission = await Device.getLocation.getPermission()
  if (permission !== 'allowed') {
    const result = await Device.getLocation.openPermissionDialog()
    if (result !== 'allowed') throw new LocationPermissionDenied()
  }
  const { coords } = await Device.getLocation({ accuracy: Accuracy.High })
  return { x: coords.longitude, y: coords.latitude, name: '출발 위치' }
}

export async function findStops(
  start: RoutePoint,
  categories: typeof purposes,
  radius: string,
): Promise<SharedRouteStop[][]> {
  const groups = categories.map(({ id }) => Array.isArray(id) ? id : [id])
  const responses = await getMyRouteList(
    { coords: { longitude: start.x, latitude: start.y } },
    groups,
    radius,
    apiOrigin,
  )
  return responses.map((places, index) =>
    filterPlaceList(places, groups[index][0]).flatMap(place => {
      const x = Number(place.pnsLon)
      const y = Number(place.pnsLat)
      if (!place.pnsLon || !place.pnsLat || !Number.isFinite(x) || !Number.isFinite(y)) return []
      return [{ x, y, name: place.name, category: categories[index].key }]
    }),
  )
}

export async function findWalkingPath(
  start: RoutePoint,
  points: SharedRouteStop[],
): Promise<SharedRouteGeometry> {
  const response = await fetch(`${apiOrigin}/api/walking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      startPoint: start,
      routePoints: points.map(point => ({ ...point, name: point.name ?? '방문 장소' })),
    }),
  })
  if (!response.ok) throw new Error('경로를 불러오지 못했어요.')
  const { path } = await response.json() as tmapWalkingRouteResponseType
  if (path.length !== points.length || path.some(segment => segment.length < 2)) {
    throw new Error('도보 경로를 찾지 못했어요.')
  }
  return { start: { x: start.x, y: start.y }, paths: path }
}
