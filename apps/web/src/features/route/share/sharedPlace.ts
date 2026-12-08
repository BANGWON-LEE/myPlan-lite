import type { TmapPoiItem } from '@/types/placeType'
import { getDistanceMeters } from '@/util/location/calibration/geo'

export type SharedPlaceDetails = {
  name: string
  category: string
  phone: string
  address: string
}

const MAX_MATCH_DISTANCE_METERS = 100

function normalizeName(name: string) {
  return name.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
}

export function findSharedPlace<T extends Pick<TmapPoiItem, 'name' | 'pnsLat' | 'pnsLon'>>(
  candidates: T[],
  name: string,
  coordinates: { latitude: number; longitude: number },
) {
  const normalizedName = normalizeName(name)
  let closest: T | null = null
  let closestDistance = MAX_MATCH_DISTANCE_METERS

  // 이름이 같은 지점 중 공유된 보행자 입구 좌표와 가장 가까운 결과를 고른다.
  for (const candidate of candidates) {
    if (typeof candidate.name !== 'string' || normalizeName(candidate.name) !== normalizedName) {
      continue
    }
    if (!candidate.pnsLat?.trim() || !candidate.pnsLon?.trim()) continue

    const latitude = Number(candidate.pnsLat)
    const longitude = Number(candidate.pnsLon)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue

    const distance = getDistanceMeters(coordinates, { latitude, longitude })
    if (distance > closestDistance || (closest && distance === closestDistance)) continue
    closest = candidate
    closestDistance = distance
  }

  return closest
}
