import { purposes } from '@/data/constant'
import type { RoutePoint, TmapCoordinate } from '@/types/routeType'

const COORDINATE_SCALE = 1_000_000
export const MAX_SHARED_URL_LENGTH = 7500
export const MAX_SHARED_PAYLOAD_BYTES = 64 * 1024

type Coordinates = Pick<RoutePoint, 'x' | 'y'>
export const MAX_SHARED_PLACE_NAME_LENGTH = 100
export type SharedRouteStop = Coordinates & { category?: string; name?: string }

export type SharedRouteGeometry = {
  start: Coordinates
  paths: TmapCoordinate[][]
}

export function buildSharedRouteUrl(
  origin: string,
  points: SharedRouteStop[],
  geometry?: SharedRouteGeometry,
) {
  const url = new URL('/share', origin)
  const route = serializeSharedRoute(points, geometry)
  for (const place of route.getAll('p')) url.searchParams.append('places', place)
  const startPoint = route.get('s')
  if (startPoint) url.searchParams.set('startPoint', startPoint)
  for (const polyline of route.getAll('l')) url.searchParams.append('polylines', polyline)
  return url.toString()
}

export function serializeSharedRoute(
  points: SharedRouteStop[],
  geometry?: SharedRouteGeometry,
) {
  const query = new URLSearchParams()
  // 장소 상세를 검색할 수 있도록 좌표, 카테고리와 함께 선택한 장소명을 담는다.
  for (const { x, y, category, name } of points) {
    const placeName = name?.trim().slice(0, MAX_SHARED_PLACE_NAME_LENGTH)
    const point = placeName
      ? [x, y, category ?? null, placeName]
      : category ? [x, y, category] : [x, y]
    query.append('p', JSON.stringify(point))
  }
  if (geometry) {
    const { x, y } = geometry.start
    query.set('s', JSON.stringify([x, y]))
    for (const path of geometry.paths) {
      query.append('l', encodePath(path))
    }
  }
  return query
}

export function parseSharedRoutePoints(values: string[]): SharedRouteStop[] {
  if (values.length > 6) return []

  const points: SharedRouteStop[] = []
  for (const value of values) {
    if (value.length > 1024) return []

    try {
      const tuple: unknown = JSON.parse(value)
      if (!Array.isArray(tuple) || (tuple.length < 2 || tuple.length > 4)) return []
      const [x, y, category, name] = tuple
      if (
        typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > 180 ||
        typeof y !== 'number' || !Number.isFinite(y) || Math.abs(y) > 90
      ) return []

      // 이전 링크의 세 번째 값에는 장소명이 들어갈 수 있으므로 등록된 카테고리 값만 사용한다.
      const knownCategory = purposes.find(purpose => purpose.key === category)
      const point: SharedRouteStop = { x, y }
      if (knownCategory) point.category = knownCategory.key
      if (typeof name === 'string' && name.trim() && name.length <= MAX_SHARED_PLACE_NAME_LENGTH) {
        point.name = name.trim()
      }
      points.push(point)
    } catch {
      return []
    }
  }
  return points
}

function encodePath(path: TmapCoordinate[]) {
  let previousX = 0
  let previousY = 0

  // 좌표를 소수점 이하 6자리로 맞춘 뒤 이전 점과의 차이를 36진수로 저장해 링크 길이를 줄인다.
  return path.flatMap(([longitude, latitude]) => {
    const x = Math.round(longitude * COORDINATE_SCALE)
    const y = Math.round(latitude * COORDINATE_SCALE)
    const deltas = [(x - previousX).toString(36), (y - previousY).toString(36)]
    previousX = x
    previousY = y
    return deltas
  }).join('.')
}

function decodePath(value: string): TmapCoordinate[] | null {
  const deltas = value.split('.')
  if (deltas.length < 4 || deltas.length % 2 !== 0) return null
  if (!deltas.every(delta => /^-?[0-9a-z]{1,6}$/.test(delta))) return null

  // 저장된 차이를 차례로 더해 경로선 좌표를 복원한다.
  let x = 0
  let y = 0
  const path: TmapCoordinate[] = []
  for (let index = 0; index < deltas.length; index += 2) {
    x += Number.parseInt(deltas[index], 36)
    y += Number.parseInt(deltas[index + 1], 36)
    if (Math.abs(x) > 180 * COORDINATE_SCALE || Math.abs(y) > 90 * COORDINATE_SCALE) {
      return null
    }
    path.push([x / COORDINATE_SCALE, y / COORDINATE_SCALE])
  }
  return path
}

export function parseSharedRouteGeometry(
  startValue: string | null,
  pathValues: string[],
  pointCount: number,
): SharedRouteGeometry | null {
  // 출발점이 있고 선택한 장소 수와 경로 구간 수가 같을 때만 경로선을 복원한다.
  if (!startValue || !pointCount || pathValues.length !== pointCount) return null
  if (pathValues.reduce((length, value) => length + value.length, 0) > MAX_SHARED_PAYLOAD_BYTES) {
    return null
  }

  const [start] = parseSharedRoutePoints([startValue])
  if (!start) return null

  const paths: TmapCoordinate[][] = []
  for (const value of pathValues) {
    const path = decodePath(value)
    if (!path) return null
    paths.push(path)
  }

  return { start, paths }
}
