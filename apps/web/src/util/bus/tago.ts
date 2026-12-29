import type { TmapPoiItem } from '@/types/placeType'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import axios from 'axios'

const TAGO_BASE_URL = 'https://apis.data.go.kr/1613000'

type TagoResponse<T> = {
  response?: {
    header?: { resultCode: string }
    body?: { totalCount?: number | string; items?: { item?: T | T[] } | '' }
  }
}

// TAGO 공통 요청을 보내고, 페이지의 항목과 전체 개수를 반환한다.
export async function getTagoPage<T>(
  operation: string,
  serviceKey: string,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({
    serviceKey,
    _type: 'json',
    pageNo: '1',
    ...params,
  })
  const { data } = await axios.get<TagoResponse<T>>(
    `${TAGO_BASE_URL}/${operation}`,
    { params: query, signal },
  )

  const result = data?.response
  // TAGO는 HTTP 200 응답에도 API 오류 코드를 담을 수 있다.
  if (result?.header?.resultCode !== '00') {
    throw new Error('TAGO returned an error')
  }

  // TAGO는 결과 수에 따라 단일 객체, 배열, 빈 값을 반환한다.
  const items = result.body?.items
  const item = items ? items.item : undefined
  return {
    items: Array.isArray(item) ? item : item ? [item] : [],
    totalCount: Number(result.body?.totalCount),
  }
}

export async function getTagoItems<T>(
  operation: string,
  serviceKey: string,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const page = await getTagoPage<T>(operation, serviceKey, params, signal)
  return page.items
}

export type TagoStopParams = { cityCode: string; nodeid: string }

export function getBusStopIds(
  query: Record<string, string | string[] | undefined>,
) {
  const { cityCode, nodeid } = query
  if (
    typeof cityCode !== 'string' ||
    !/^\d+$/.test(cityCode) ||
    typeof nodeid !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(nodeid)
  )
    return null
  return { cityCode, nodeid }
}
type StopCoordinates = { gpsLati: string; gpsLong: string }

export function getBusStopCoordinates(
  query: Record<string, string | string[] | undefined>,
) {
  const { gpsLati, gpsLong } = query
  if (
    typeof gpsLati !== 'string' ||
    !gpsLati.trim() ||
    !(Math.abs(Number(gpsLati)) <= 90) ||
    typeof gpsLong !== 'string' ||
    !gpsLong.trim() ||
    !(Math.abs(Number(gpsLong)) <= 180)
  ) {
    return null
  }
  return { gpsLati, gpsLong }
}

type NearbyTagoStop = {
  nodeid?: string
  nodenm?: string
  nodeno?: number | string
  citycode?: number | string
  gpslati?: number | string
  gpslong?: number | string
}

const nearbyStopsCache = new Map<
  string,
  { expiresAt: number; result: Promise<TmapPoiItem[]> }
>()

// 중심 좌표, 요청 개수, 페이지가 같으면 5분간 결과를 재사용하며 동시 요청도 합친다.
export function getNearbyTagoPlaces(serviceKey: string, coordinates: StopCoordinates, count = 18, pageNo = 1) {
  const key = `${Number(coordinates.gpsLati)}:${Number(coordinates.gpsLong)}:${count}:${pageNo}`
  const cached = nearbyStopsCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.result

  nearbyStopsCache.delete(key)
  if (nearbyStopsCache.size >= 1000) {
    const oldest = nearbyStopsCache.keys().next().value
    if (oldest !== undefined) nearbyStopsCache.delete(oldest)
  }

  const result = fetchNearbyTagoPlaces(serviceKey, coordinates, count, pageNo).catch(error => {
    if (nearbyStopsCache.get(key)?.result === result) nearbyStopsCache.delete(key)
    throw error
  })
  nearbyStopsCache.set(key, { expiresAt: Date.now() + 5 * 60_000, result })
  return result
}

// TAGO의 500m 반경 조회 결과를 기존 장소 카드 형식으로 변환한다.
export async function fetchNearbyTagoPlaces(
  serviceKey: string, coordinates: StopCoordinates, count: number, pageNo: number,
  signal = AbortSignal.timeout(8000),
) {
  const stops = await getTagoItems<NearbyTagoStop>(
    'BusSttnInfoInqireService/getCrdntPrxmtSttnList',
    serviceKey,
    { ...coordinates, numOfRows: String(count), pageNo: String(pageNo) },
    signal,
  )

  const places = new Map<string, TmapPoiItem>()
  for (const stop of stops) {
    const place = toTagoPlace(stop, coordinates)
    if (place) places.set(place.id, place)
  }
  return [...places.values()].sort((a, b) => Number(a.radius) - Number(b.radius))
}

function toTagoPlace(stop: NearbyTagoStop, center: StopCoordinates): TmapPoiItem | undefined {
  const ids = getBusStopIds({ nodeid: stop.nodeid, cityCode: String(stop.citycode ?? '') })
  const name = stop.nodenm?.trim()
  const location = getBusStopCoordinates({
    gpsLati: String(stop.gpslati ?? ''),
    gpsLong: String(stop.gpslong ?? ''),
  })
  if (!ids || !name || !location || name.endsWith('(미정차)')) return undefined

  const distance = getDistanceMeters(
    { latitude: Number(center.gpsLati), longitude: Number(center.gpsLong) },
    { latitude: Number(location.gpsLati), longitude: Number(location.gpsLong) },
  )
  return {
    id: `${ids.cityCode}:${ids.nodeid}`, name, pkey: '', navSeq: '', collectionType: '',
    middleBizName: '버스정류장',
    telNo: '', newAddressList: { newAddress: [] },
    radius: String(distance / 1000),
    noorLat: location.gpsLati, noorLon: location.gpsLong,
    frontLat: location.gpsLati, frontLon: location.gpsLong,
    tagoStop: { ...ids, stopNumber: stop.nodeno ? String(stop.nodeno) : undefined },
  }
}

export function normalizeBusStopName(name: string) {
  return name.replace(/\[버스정류장\]|\s+/g, '')
}

// 명칭 검색 응답의 이름과 실제 좌표가 일치하는 TAGO 정류소만 반환한다.
export async function findTagoPlaceByName(
  serviceKey: string, cityCode: string, name: string,
  candidate: StopCoordinates, center: StopCoordinates, signal: AbortSignal,
) {
  const stops = await getTagoItems<NearbyTagoStop>(
    'BusSttnInfoInqireService/getSttnNoList',
    serviceKey, { cityCode, nodeNm: name, numOfRows: '20' }, signal,
  )
  const normalized = normalizeBusStopName(name)
  const candidatePoint = { latitude: Number(candidate.gpsLati), longitude: Number(candidate.gpsLong) }
  let closest: TmapPoiItem | undefined
  let closestDistance = 30
  for (const stop of stops) {
    const place = toTagoPlace({ ...stop, citycode: cityCode }, center)
    if (!place || normalizeBusStopName(place.name) !== normalized) continue

    const distance = getDistanceMeters(candidatePoint, {
      latitude: Number(place.noorLat), longitude: Number(place.noorLon),
    })
    if (distance > closestDistance) continue
    closest = place
    closestDistance = distance
  }
  return closest
}

const stopCache = new Map<
  string,
  { expiresAt: number; result: Promise<TagoStopParams | null> }
>()

// 좌표 주변의 첫 TAGO 정류소를 기존 장소의 도착 정보 조회에 연결한다.
export function resolveTagoStop(
  serviceKey: string,
  coordinates: StopCoordinates,
) {
  const key = `${Number(coordinates.gpsLati)}:${Number(coordinates.gpsLong)}`
  const now = Date.now()
  const cached = stopCache.get(key)
  if (cached && cached.expiresAt > now) return cached.result

  stopCache.delete(key)
  if (stopCache.size >= 1000) {
    const oldest = stopCache.keys().next().value
    if (oldest !== undefined) stopCache.delete(oldest)
  }

  // 목록의 방면 조회와 카드 선택 시 도착 조회가 같은 정류소 매칭을 공유한다.
  const result = getTagoItems<{ nodeid: string; citycode: string | number }>(
    'BusSttnInfoInqireService/getCrdntPrxmtSttnList',
    serviceKey,
    { ...coordinates, numOfRows: '1' },
    AbortSignal.timeout(5000),
  )
    .then(([stop]) => {
      if (stop?.nodeid && stop.citycode)
        return { nodeid: stop.nodeid, cityCode: String(stop.citycode) }
      if (stopCache.get(key)?.result === result) stopCache.delete(key)
      return null
    })
    .catch(error => {
      if (stopCache.get(key)?.result === result) stopCache.delete(key)
      throw error
    })
  stopCache.set(key, { expiresAt: now + 60 * 60_000, result })
  return result
}
