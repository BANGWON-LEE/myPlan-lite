import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { buildCompressedSharedRouteUrl } from './compressedSharedRoute'
import { readSharedRoute } from './readSharedRoute'
import { buildSharedRouteUrl, serializeSharedRoute, type SharedRouteGeometry } from './sharedRoute'

const origin = 'https://example.com'
const start = { x: 127.01, y: 37.52 }
const points = [{ x: 127.011, y: 37.521, category: 'pharmacy' }]
const geometry: SharedRouteGeometry = {
  start,
  paths: [Array.from({ length: 101 }, (_, index) => [
    (127010000 + index * 10) / 1000000,
    (37520000 + index * 10) / 1000000,
  ])],
}

describe('compressed route links', () => {
  it('shortens the link and restores its stops, origin and geometry', async () => {
    const link = await buildCompressedSharedRouteUrl(origin, points, geometry)
    expect(link.length).toBeLessThan(buildSharedRouteUrl(origin, points, geometry).length)

    const legacyPayload = gzipSync(serializeSharedRoute(points, geometry).toString())
      .toString('base64url')
    expect(link.length).toBeLessThan(`${origin}/share?compressedRoute=${legacyPayload}`.length)

    const payload = new URL(link).searchParams.get('binaryRoute')!
    expect(await readSharedRoute({ binaryRoute: payload })).toEqual({ points, geometry })
    expect(await readSharedRoute({ compressedRoute: legacyPayload })).toEqual({ points, geometry })
  })

  it('keeps uncompressed query links readable', async () => {
    const newQuery = new URL(buildSharedRouteUrl(origin, points, geometry)).searchParams
    expect(await readSharedRoute({
      places: newQuery.getAll('places'),
      startPoint: newQuery.get('startPoint')!,
      polylines: newQuery.getAll('polylines'),
    })).toEqual({ points, geometry })

  })

  it('rejects malformed and oversized decompressed payloads', async () => {
    const oversized = gzipSync('p='.repeat(40_000)).toString('base64url')

    await expect(readSharedRoute({ compressedRoute: '!invalid' })).resolves.toEqual({ points: [], geometry: null })
    const truncatedBinary = gzipSync(Buffer.from([127])).toString('base64url')
    await expect(readSharedRoute({ binaryRoute: truncatedBinary })).resolves.toEqual({
      points: [],
      geometry: null,
    })
    await expect(readSharedRoute({ compressedRoute: oversized })).resolves.toEqual({ points: [], geometry: null })
  })
})
