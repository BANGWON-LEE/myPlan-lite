import type { TmapPoiItem, TmapPoiResponse } from '@/types/placeType'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import axios from 'axios'
import { findTagoPlaceByName, getBusStopCoordinates, normalizeBusStopName } from './tago'

type StopCoordinates = NonNullable<ReturnType<typeof getBusStopCoordinates>>

function isCoveredByTago(name: string, position: StopCoordinates, stops: TmapPoiItem[]) {
  const normalized = normalizeBusStopName(name)
  const point = { latitude: Number(position.gpsLati), longitude: Number(position.gpsLong) }
  return stops.some(stop => normalizeBusStopName(stop.name) === normalized
    && getDistanceMeters(point, {
      latitude: Number(stop.noorLat), longitude: Number(stop.noorLon),
    }) <= 30)
}

// TMAP은 누락 후보를 찾는 데만 사용하고, 결과로는 TAGO에서 확인한 정류소를 반환한다.
export async function supplementTagoStops(
  tagoStops: TmapPoiItem[],
  center: StopCoordinates,
  options: { serviceKey: string; appkey: string; radius: string; count: number },
) {
  const { serviceKey, appkey, radius, count } = options
  const cityCodes = [...new Set(tagoStops.flatMap(stop => stop.tagoStop ? [stop.tagoStop.cityCode] : []))].slice(0, 3)
  if (!cityCodes.length) return []

  const signal = AbortSignal.timeout(4000)
  const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
    'https://apis.openapi.sk.com/tmap/pois/search/around',
    {
      headers: { appkey }, signal,
      params: {
        version: 1, centerLat: center.gpsLati, centerLon: center.gpsLong,
        categories: '버스정류장', sort: 'distance', radius, count,
      },
    },
  )
  const candidates = (data?.searchPoiInfo?.pois?.poi ?? []).flatMap(place => {
    const position = getBusStopCoordinates({ gpsLati: place.noorLat, gpsLong: place.noorLon })
      ?? getBusStopCoordinates({ gpsLati: place.frontLat, gpsLong: place.frontLon })
    const name = place.name.replace(/\[버스정류장\]/g, '').trim()
    return position && name && !isCoveredByTago(name, position, tagoStops) ? [{ name, position }] : []
  })

  const confirmed: TmapPoiItem[] = []
  for (let index = 0; index < candidates.length && !signal.aborted; index += 4) {
    const batch = candidates.slice(index, index + 4)
    const results = await Promise.all(batch.map(async ({ name, position }) => {
      for (const cityCode of cityCodes) {
        if (signal.aborted) return undefined
        const stop = await findTagoPlaceByName(serviceKey, cityCode, name, position, center, signal)
          .catch(() => undefined)
        if (stop) return stop
      }
    }))
    for (const result of results) {
      if (result) confirmed.push(result)
    }
  }
  return confirmed
}
