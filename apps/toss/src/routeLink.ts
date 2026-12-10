import { decodeBinarySharedRoute } from '@/features/route/share/binarySharedRoute'
import { buildShareableRouteUrl } from '@/features/route/share/buildShareableRouteUrl'
import {
  MAX_SHARED_PAYLOAD_BYTES,
  MAX_SHARED_URL_LENGTH,
  parseSharedRouteGeometry,
  parseSharedRoutePoints,
  type SharedRouteGeometry,
  type SharedRouteStop,
} from '@/features/route/share/sharedRoute'

export async function buildMiniAppRoute(
  appName: string,
  points: SharedRouteStop[],
  geometry: SharedRouteGeometry,
) {
  const origin = `intoss://${appName}`
  return buildShareableRouteUrl(origin, points, geometry)
}

export async function readMiniAppRoute(query: URLSearchParams) {
  const invalid = { points: [], geometry: null }
  const binary = query.get('binaryRoute')
  const payload = binary ?? query.get('compressedRoute')
  if (payload === null) {
    const points = parseSharedRoutePoints(query.getAll('places'))
    return {
      points,
      geometry: parseSharedRouteGeometry(query.get('startPoint'), query.getAll('polylines'), points.length),
    }
  }
  if (payload.length > MAX_SHARED_URL_LENGTH || !/^[A-Za-z0-9_-]+$/.test(payload)) return invalid

  try {
    const bytes = Uint8Array.from(atob(payload.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    const reader = stream.getReader()
    const output = new Uint8Array(MAX_SHARED_PAYLOAD_BYTES)
    let length = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (length + value.length > output.length) {
        await reader.cancel()
        return invalid
      }
      output.set(value, length)
      length += value.length
    }
    const data = output.subarray(0, length)
    if (binary !== null) return decodeBinarySharedRoute(data) ?? invalid
    const route = new URLSearchParams(new TextDecoder().decode(data))
    const points = parseSharedRoutePoints(route.getAll('p'))
    return {
      points,
      geometry: parseSharedRouteGeometry(route.get('s'), route.getAll('l'), points.length),
    }
  } catch {
    return invalid
  }
}
