import { encodeBinarySharedRoute } from './binarySharedRoute'
import {
  buildSharedRouteUrl,
  MAX_SHARED_PAYLOAD_BYTES,
  serializeSharedRoute,
  type SharedRouteGeometry,
  type SharedRouteStop,
} from './sharedRoute'

async function gzipPayload(bytes: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer())
  // 압축한 바이트를 URL 쿼리에 넣을 수 있도록 Base64URL로 변환한다.
  return btoa(Array.from(compressed, byte => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export async function buildCompressedSharedRouteUrl(
  origin: string,
  points: SharedRouteStop[],
  geometry: SharedRouteGeometry,
) {
  // 브라우저가 gzip 압축을 지원하지 않으면 기존 쿼리 형식으로 링크를 만든다.
  if (typeof CompressionStream === 'undefined') {
    return buildSharedRouteUrl(origin, points, geometry)
  }

  const text = new TextEncoder().encode(serializeSharedRoute(points, geometry).toString())
  const binary = encodeBinarySharedRoute(points, geometry)
  const [textPayload, binaryPayload] = await Promise.all([
    text.length <= MAX_SHARED_PAYLOAD_BYTES ? gzipPayload(text) : null,
    binary.length <= MAX_SHARED_PAYLOAD_BYTES ? gzipPayload(binary) : null,
  ])

  const url = new URL('/share', origin)
  // 경로에 따라 문자열 압축이 더 짧을 수도 있으므로 실제 결과를 비교한다.
  if (binaryPayload && (!textPayload || binaryPayload.length + 'binaryRoute'.length < textPayload.length + 'compressedRoute'.length)) {
    url.searchParams.set('binaryRoute', binaryPayload)
  } else if (textPayload) {
    url.searchParams.set('compressedRoute', textPayload)
  } else {
    throw new RangeError('Shared route exceeds the payload limit')
  }

  return url.toString()
}
