import { describe, expect, it } from 'vitest'
import { findSharedPlace } from './sharedPlace'
import { parseSharedRoutePoints, serializeSharedRoute } from './sharedRoute'

describe('shared place details', () => {
  it('keeps the lookup name and category in new links', () => {
    const point = { x: 127, y: 37, category: 'pharmacy', name: '서울숲 약국' }
    expect(parseSharedRoutePoints(serializeSharedRoute([point]).getAll('p'))).toEqual([point])
  })

  it('uses the closest matching name within 100 meters', () => {
    const wrongName = { name: '다른 약국', pnsLon: '127', pnsLat: '37' }
    const far = { name: '서울숲 약국', pnsLon: '127.02', pnsLat: '37' }
    const near = { name: '서울숲약국', pnsLon: '127.0001', pnsLat: '37' }
    const closest = { name: '서울숲 약국', pnsLon: '127.00002', pnsLat: '37' }
    const coordinates = { longitude: 127, latitude: 37 }
    expect(findSharedPlace([wrongName, near, far, closest], '서울숲 약국', coordinates)).toBe(closest)
    expect(findSharedPlace([wrongName, far], '서울숲 약국', coordinates)).toBeNull()
  })
})
