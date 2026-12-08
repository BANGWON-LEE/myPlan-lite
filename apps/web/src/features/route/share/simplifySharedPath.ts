import type { TmapCoordinate } from '@/types/routeType'

export const DEFAULT_SHARED_PATH_TOLERANCE_METERS = 2.2
const METERS_PER_DEGREE = 111_320

function distanceToSegmentSquared(
  [longitude, latitude]: TmapCoordinate,
  [startLongitude, startLatitude]: TmapCoordinate,
  [endLongitude, endLatitude]: TmapCoordinate,
) {
  // 짧은 도보 구간에서는 위도에 맞춰 경도 차이를 미터로 환산한다.
  const longitudeScale = METERS_PER_DEGREE * Math.cos(
    (startLatitude + endLatitude) * Math.PI / 360,
  )
  const x = (longitude - startLongitude) * longitudeScale
  const y = (latitude - startLatitude) * METERS_PER_DEGREE
  const endX = (endLongitude - startLongitude) * longitudeScale
  const endY = (endLatitude - startLatitude) * METERS_PER_DEGREE
  const lengthSquared = endX ** 2 + endY ** 2
  const projection = lengthSquared ? (x * endX + y * endY) / lengthSquared : 0
  const ratio = Math.max(0, Math.min(1, projection))

  return (x - ratio * endX) ** 2 + (y - ratio * endY) ** 2
}

export function simplifySharedPath(
  path: TmapCoordinate[],
  toleranceMeters = DEFAULT_SHARED_PATH_TOLERANCE_METERS,
) {
  if (path.length <= 2) return path

  const last = path.length - 1
  const keep = new Uint8Array(path.length)
  keep[0] = 1
  keep[last] = 1
  const ranges: [number, number][] = [[0, last]]

  // 양 끝을 잇는 선에서 허용 오차보다 멀리 벗어나는 점이 있으면 그 점에서 구간을 나눈다.
  while (ranges.length > 0) {
    const [first, end] = ranges.pop()!
    let farthest = first
    let maxDistance = toleranceMeters ** 2

    for (let index = first + 1; index < end; index++) {
      const distance = distanceToSegmentSquared(path[index], path[first], path[end])
      if (distance > maxDistance) {
        farthest = index
        maxDistance = distance
      }
    }

    if (farthest !== first) {
      keep[farthest] = 1
      ranges.push([first, farthest], [farthest, end])
    }
  }

  return path.filter((_, index) => keep[index])
}
