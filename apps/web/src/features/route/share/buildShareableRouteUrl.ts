import { buildCompressedSharedRouteUrl } from './compressedSharedRoute'
import {
  MAX_SHARED_URL_LENGTH,
  type SharedRouteGeometry,
  type SharedRouteStop,
} from './sharedRoute'
import {
  DEFAULT_SHARED_PATH_TOLERANCE_METERS,
  simplifySharedPath,
} from './simplifySharedPath'

const TOLERANCE_STEPS_METERS = [DEFAULT_SHARED_PATH_TOLERANCE_METERS, 3.4, 4.7]

export async function buildShareableRouteUrl(
  origin: string,
  points: SharedRouteStop[],
  geometry: SharedRouteGeometry,
) {
  // 링크가 길 때만 허용 오차를 높이며, 매번 원본 경로에서 다시 단순화한다.
  for (const tolerance of TOLERANCE_STEPS_METERS) {
    try {
      const link = await buildCompressedSharedRouteUrl(origin, points, {
        start: geometry.start,
        paths: geometry.paths.map(path => simplifySharedPath(path, tolerance)),
      })
      if (link.length <= MAX_SHARED_URL_LENGTH) return link
    } catch (error) {
      // 압축 전 데이터가 너무 큰 경우에도 다음 허용 오차로 시도한다.
      if (!(error instanceof RangeError)) throw error
    }
  }

  return null
}
