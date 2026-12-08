import { describe, expect, it } from 'vitest'
import {
  buildSharedRouteUrl,
  parseSharedRouteGeometry,
  parseSharedRoutePoints,
} from './sharedRoute'

describe('shared route URLs', () => {
  it('preserves categories, coordinates and visit order', () => {
    const points = [
      { x: 127.01, y: 37.52, category: 'pharmacy' },
      { x: 127.02, y: 37.53, category: 'parking' },
    ]
    const url = new URL(buildSharedRouteUrl('https://example.com', points))

    expect(url.pathname).toBe('/share')
    expect(url.searchParams.getAll('places')).toEqual([
      '[127.01,37.52,"pharmacy"]',
      '[127.02,37.53,"parking"]',
    ])
    expect(parseSharedRoutePoints(url.searchParams.getAll('places'))).toEqual(points)
  })

  it('rejects invalid coordinates and oversized routes', () => {
    expect(parseSharedRoutePoints(['[127,91,"약국"]'])).toEqual([])
    expect(parseSharedRoutePoints(['[127,null,"약국"]'])).toEqual([])
    expect(parseSharedRoutePoints(Array(20).fill('[127,37,"약국"]'))).toEqual([])
  })

  it('keeps coordinates from older links without displaying their place names', () => {
    expect(parseSharedRoutePoints(['[127,37,"동네 약국"]'])).toEqual([
      { x: 127, y: 37 },
    ])
  })
})

it('round-trips the sender start and segmented walking geometry', () => {
  const start = { x: 127.0123456, y: 37.5123456 }
  const points = [{ x: 127.013, y: 37.513, category: 'pharmacy' }]
  const paths: [number, number][][] = [
    [[start.x, start.y], [127.0127, 37.5128], [points[0].x, points[0].y]],
  ]
  const url = new URL(
    buildSharedRouteUrl('https://example.com', points, { start, paths }),
  )
  expect(url.searchParams.get('startPoint')).toBe('[127.0123456,37.5123456]')
  expect(
    parseSharedRouteGeometry(url.searchParams.get('startPoint'), url.searchParams.getAll('polylines'), 1),
  ).toEqual({
    start,
    paths: [[[127.012346, 37.512346], [127.0127, 37.5128], [127.013, 37.513]]],
  })
})

it('rejects malformed geometry and mismatched segment counts', () => {
  expect(parseSharedRouteGeometry('[127,37,"출발점"]', ['!'], 1)).toBeNull()
  expect(parseSharedRouteGeometry('[127,37,"출발점"]', [], 1)).toBeNull()
})
