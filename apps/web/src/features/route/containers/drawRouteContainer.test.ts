import { renderRouteMarker } from '../components/RouteMarker'
import { PURPOSE_TO_CATEGORY_KEY, purposes } from '@/data/constant'
import { expect, it } from 'vitest'
import { getBusStopBearing, getRoutePointFromPlace, getSelectedRoutePoints } from './drawRouteContainer'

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

it('keeps the TAGO ID for verified bus routing and identifies TMAP-only bus stops', () => {
  const stop = {
    id: 'bus-stop', pkey: '100', navSeq: '', collectionType: '',
    name: '버스정류장', telNo: '', radius: '', newAddressList: { newAddress: [] },
    frontLon: '127', frontLat: '37',
  }
  const tagoStop = { cityCode: '31070', nodeid: 'GGB214000494' }
  const routeList = { busStop: [stop, { ...stop, tagoStop }] }
  const [tmapPoint] = getSelectedRoutePoints(['버스정류장'], routeList, {})
  const [tagoPoint] = getSelectedRoutePoints(['버스정류장'], routeList, { busStop: 1 })
  expect(tmapPoint).toMatchObject({ category: 'busStop', x: 127, y: 37 })
  expect(tagoPoint?.tagoStop).toEqual(tagoStop)
})

it('follows the first distinct segment of the bus stop path through a turn', () => {
  expect(getBusStopBearing([[127, 37], [127, 37], [127, 37.0001], [127.001, 37.0001]])).toBe(0)
  expect(getBusStopBearing([[127, 37], [127, 37]])).toBeUndefined()
})

it('renders a road path bearing directly without reversing it', () => {
  const busStopBearing = getBusStopBearing([[127, 37], [127.0001, 37], [127.0002, 37]])
  expect(renderRouteMarker({ index: 1, color: 'bg-blue-500', busStopBearing })).toContain('rotate(90deg)')
})

it('corrects an initial road segment that points away from the actual next stop', () => {
  const from: [number, number] = [127.06255, 37.0432833]
  const to: [number, number] = [127.0675333, 37.0401833]
  expect(getBusStopBearing([[127.06255, 37.04328], [127.06245, 37.04336]], { from, to })).toBeCloseTo(135, 0)
  expect(getBusStopBearing([[127.06255, 37.04328], [127.06265, 37.04320]], { from, to })).toBeCloseTo(135, 0)
  expect(getBusStopBearing(undefined, { from, to })).toBeCloseTo(127.93, 2)
})

it('uses the first four road points without including a later turn', () => {
  const bearing = getBusStopBearing([
    [127, 37], [127, 37.0001], [127.000025, 37.0002], [127.00005, 37.0003], [127.001, 37.0003],
  ])
  expect(bearing).toBeCloseTo(7.58, 1)
})
