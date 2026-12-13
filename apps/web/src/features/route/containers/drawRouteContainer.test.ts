import { PURPOSE_TO_CATEGORY_KEY, purposes } from '@/data/constant'
import { expect, it } from 'vitest'
import { getRoutePointFromPlace } from './drawRouteContainer'

it('uses the POI entrance when the transit result has no pedestrian entrance', () => {
  expect(getRoutePointFromPlace({
    name: '평택역',
    frontLat: '36.99182824',
    frontLon: '127.08663840',
  })).toEqual({ name: '평택역', x: 127.0866384, y: 36.99182824 })
})

it('registers transit options for both purpose selection and route points', () => {
  const options = purposes.filter(({ key }) => key === 'busStop' || key === 'subwayStation')
  const ids = options.map(({ id }) => typeof id === 'string' ? id : id[0])
  expect(ids).toEqual(['버스정류장', '지하철역'])
  expect(ids.map(id => PURPOSE_TO_CATEGORY_KEY[id])).toEqual([
    'busStop',
    'subwayStation',
  ])
})
