import { describe, expect, it } from 'vitest'
import type { TmapCoordinate } from '@/types/routeType'
import { buildCompressedSharedRouteUrl } from './compressedSharedRoute'
import { simplifySharedPath } from './simplifySharedPath'

describe('shared walking geometry', () => {
  it('drops small deviations while keeping both endpoints', () => {
    const path: TmapCoordinate[] = [
      [127, 37],
      [127.00005, 37.000019], // 기준선에서 약 2.12m 벗어난 점
      [127.0001, 37],
    ]
    expect(simplifySharedPath(path)).toEqual([path[0], path[2]])
  })

  it('keeps a sharp turn above the tolerance', () => {
    const path: TmapCoordinate[] = [
      [127, 37],
      [127.0001, 37],
      [127.0001, 37.0001],
    ]
    expect(simplifySharedPath(path)).toEqual(path)
  })

  it('keeps the bend in a route that ends where it began', () => {
    const path: TmapCoordinate[] = [
      [127, 37],
      [127.0001, 37],
      [127, 37],
    ]
    expect(simplifySharedPath(path)).toEqual(path)
  })
})

it('keeps the endpoints and turn while shortening the shared link', async () => {
  const start: TmapCoordinate = [127, 37]
  const turn: TmapCoordinate = [127.001, 37]
  const end: TmapCoordinate = [127.001, 37.001]
  const path: TmapCoordinate[] = [
    ...Array.from({ length: 100 }, (_, index): TmapCoordinate => [
      start[0] + index / 100_000,
      start[1] + (index % 7) / 1_000_000,
    ]),
    turn,
    ...Array.from({ length: 99 }, (_, index): TmapCoordinate => [
      turn[0] + (index % 7) / 1_000_000,
      turn[1] + (index + 1) / 100_000,
    ]),
    end,
  ]
  const simplified = simplifySharedPath(path)
  expect(simplified).toEqual([start, turn, end])

  const origin = 'https://example.com'
  const points = [{ x: end[0], y: end[1], category: 'pharmacy' }]
  const startPoint = { x: start[0], y: start[1] }
  const originalUrl = await buildCompressedSharedRouteUrl(origin, points, {
    start: startPoint,
    paths: [path],
  })
  const simplifiedUrl = await buildCompressedSharedRouteUrl(origin, points, {
    start: startPoint,
    paths: [simplified],
  })
  expect(simplifiedUrl.length).toBeLessThan(originalUrl.length)
})
