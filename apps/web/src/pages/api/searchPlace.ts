import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import type { PlaceSearchResult, TmapPoiResponse } from '@/types/placeType'
import { handleTossCors } from '@/util/common/tossCors'

function readCoordinate(value: unknown, limit: number) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null
}

export default async function searchPlace(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS')
    return res.status(405).json({ error: 'GET 요청만 지원해요.' })
  }

  const purpose = typeof req.query.purpose === 'string' ? req.query.purpose.trim() : ''
  if (!purpose || purpose.length > 100) {
    return res.status(400).json({ error: '장소 이름이나 주소를 100자 이내로 입력해 주세요.' })
  }

  const appKey = process.env.TMAP_APP_KEY
  if (!appKey) return res.status(503).json({ error: '장소 검색을 사용할 수 없어요.' })

  try {
    const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
      'https://apis.openapi.sk.com/tmap/pois',
      {
        headers: { appkey: appKey },
        params: {
          version: 1,
          searchKeyword: purpose,
          searchType: 'all',
          searchtypCd: 'A',
          count: 10,
          resCoordType: 'WGS84GEO',
        },
        timeout: 5000,
      },
    )
    const candidates = data?.searchPoiInfo?.pois?.poi
    const places: PlaceSearchResult[] = []
    for (const place of Array.isArray(candidates) ? candidates : []) {
      const latitude = readCoordinate(place.pnsLat, 90)
      const longitude = readCoordinate(place.pnsLon, 180)
      if (!place.name?.trim() || latitude === null || longitude === null) continue

      places.push({
        id: place.id || place.pkey || `${place.name}:${latitude}:${longitude}`,
        name: place.name,
        address: place.newAddressList?.newAddress?.[0]?.fullAddressRoad ||
          [place.upperAddrName, place.middleAddrName, place.lowerAddrName, place.detailAddrName]
            .filter(Boolean).join(' '),
        latitude,
        longitude,
      })
    }
    return res.status(200).json({ places })
  } catch {
    return res.status(502).json({ error: '장소를 검색하지 못했어요. 다시 시도해 주세요.' })
  }
}
