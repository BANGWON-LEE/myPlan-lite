import type { TmapCoordinate } from '@/types/routeType'
import {
  parseSharedRoutePoints,
  serializeSharedRoute,
  type SharedRouteGeometry,
  type SharedRouteStop,
} from './sharedRoute'

const SCALE = 1_000_000
const MAX_VARINT_BYTES = 5

export function encodeBinarySharedRoute(
  points: SharedRouteStop[],
  geometry: SharedRouteGeometry,
) {
  const metadata = serializeSharedRoute(points)
  metadata.set('s', JSON.stringify([geometry.start.x, geometry.start.y]))
  const header = new TextEncoder().encode(metadata.toString())
  const bytes: number[] = []

  function writeUnsigned(value: number) {
    while (value >= 128) {
      bytes.push((value % 128) + 128)
      value = Math.floor(value / 128)
    }
    bytes.push(value)
  }

  function writeDelta(value: number) {
    writeUnsigned(value < 0 ? -2 * value - 1 : 2 * value)
  }

  writeUnsigned(header.length)
  for (const byte of header) bytes.push(byte)

  // 출발점부터 이전 좌표와의 차이를 기록한다. 작은 차이는 적은 바이트로 저장된다.
  let previousX = Math.round(geometry.start.x * SCALE)
  let previousY = Math.round(geometry.start.y * SCALE)
  for (const path of geometry.paths) {
    writeUnsigned(path.length)
    for (const [longitude, latitude] of path) {
      const x = Math.round(longitude * SCALE)
      const y = Math.round(latitude * SCALE)
      writeDelta(x - previousX)
      writeDelta(y - previousY)
      previousX = x
      previousY = y
    }
  }

  return Uint8Array.from(bytes)
}

export function decodeBinarySharedRoute(bytes: Uint8Array) {
  let offset = 0

  function readUnsigned() {
    let value = 0
    for (let index = 0; index < MAX_VARINT_BYTES && offset < bytes.length; index++) {
      const byte = bytes[offset++]
      value += (byte % 128) * 128 ** index
      if (byte < 128) return value
    }
    throw new Error('Invalid route integer')
  }

  function readDelta() {
    const value = readUnsigned()
    return value % 2 ? -(value + 1) / 2 : value / 2
  }

  const headerLength = readUnsigned()
  const headerEnd = offset + headerLength
  if (headerEnd > bytes.length) return null
  const metadata = new URLSearchParams(
    new TextDecoder().decode(bytes.subarray(offset, headerEnd)),
  )
  offset = headerEnd

  const points = parseSharedRoutePoints(metadata.getAll('p'))
  const [start] = parseSharedRoutePoints(metadata.getAll('s'))
  if (!points.length || !start || metadata.getAll('s').length !== 1) return null

  let x = Math.round(start.x * SCALE)
  let y = Math.round(start.y * SCALE)
  const paths: TmapCoordinate[][] = []
  for (const _point of points) {
    const count = readUnsigned()
    // 좌표 하나에는 최소 2바이트가 필요하므로 남은 데이터보다 큰 개수는 거부한다.
    if (count < 2 || count > (bytes.length - offset) / 2) return null
    const path: TmapCoordinate[] = []
    for (let index = 0; index < count; index++) {
      x += readDelta()
      y += readDelta()
      if (Math.abs(x) > 180 * SCALE || Math.abs(y) > 90 * SCALE) return null
      path.push([x / SCALE, y / SCALE])
    }
    paths.push(path)
  }

  return offset === bytes.length ? { points, geometry: { start, paths } } : null
}
