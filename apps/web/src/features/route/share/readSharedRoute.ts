import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import { decodeBinarySharedRoute } from './binarySharedRoute'
import {
  MAX_SHARED_PAYLOAD_BYTES,
  MAX_SHARED_URL_LENGTH,
  parseSharedRouteGeometry,
  parseSharedRoutePoints,
} from './sharedRoute'

const decompress = promisify(gunzip)

type QueryValue = string | string[]

type SharedRouteQuery = {
  binaryRoute?: QueryValue
  compressedRoute?: QueryValue
  places?: QueryValue
  startPoint?: QueryValue
  polylines?: QueryValue
}

function readRoute(query: URLSearchParams) {
  const points = parseSharedRoutePoints(query.getAll('p'))
  const geometry = parseSharedRouteGeometry(
    query.get('s'),
    query.getAll('l'),
    points.length,
  )
  return { points, geometry }
}

export async function readSharedRoute(queryParameters: SharedRouteQuery) {
  // URL의 압축 형식에 맞춰 경로 데이터를 복원한다.
  const binaryRoute = queryParameters.binaryRoute
  const compressedRoute = queryParameters.compressedRoute
  const payload = binaryRoute ?? compressedRoute
  if (payload !== undefined) {
    if (
      typeof payload !== 'string' ||
      payload.length > MAX_SHARED_URL_LENGTH ||
      !/^[A-Za-z0-9_-]+$/.test(payload)
    ) {
      return { points: [], geometry: null }
    }

    try {
      // 수정 가능한 링크이므로 압축을 푼 데이터의 최대 크기를 먼저 제한한다.
      const bytes = await decompress(Buffer.from(payload, 'base64url'), {
        maxOutputLength: MAX_SHARED_PAYLOAD_BYTES,
      })
      if (binaryRoute !== undefined) {
        return decodeBinarySharedRoute(bytes) ?? { points: [], geometry: null }
      }
      return readRoute(new URLSearchParams(bytes.toString('utf8')))
    } catch {
      return { points: [], geometry: null }
    }
  }

  // 압축하지 않은 링크는 장소, 출발점, 경로선을 쿼리에서 바로 읽는다.
  const places = queryParameters.places
  const startPoint = queryParameters.startPoint
  const polylines = queryParameters.polylines
  const query = new URLSearchParams()
  for (const point of Array.isArray(places) ? places : places ? [places] : [])
    query.append('p', point)
  if (typeof startPoint === 'string') query.set('s', startPoint)
  for (const path of Array.isArray(polylines)
    ? polylines
    : polylines
      ? [polylines]
      : [])
    query.append('l', path)
  return readRoute(query)
}
