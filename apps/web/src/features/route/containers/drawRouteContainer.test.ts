import { expect, it } from 'vitest'
import { getRoutePointFromPlace } from './drawRouteContainer'

it('uses the POI entrance when the transit result has no pedestrian entrance', () => {
  expect(getRoutePointFromPlace({
    name: '평택역',
    frontLat: '36.99182824',
    frontLon: '127.08663840',
  })).toEqual({ name: '평택역', x: 127.0866384, y: 36.99182824 })
})
