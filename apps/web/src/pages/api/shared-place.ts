import { handleTossCors } from '@/util/common/tossCors'
import axios from 'axios'
import type { NextApiRequest, NextApiResponse } from 'next'
import { MAX_SHARED_PLACE_NAME_LENGTH } from '@/features/route/share/sharedRoute'
import { findSharedPlace, type SharedPlaceDetails } from '@/features/route/share/sharedPlace'
import type { TmapPoiResponse } from '@/types/placeType'

function readCoordinate(value: string | string[] | undefined, limit: number) {
  if (typeof value !== 'string' || !value.trim()) return null
  const number = Number(value)
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null
}

export default async function getSharedPlace(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'GET 요청만 지원해요.' })
  }

  const name = typeof req.query.name === 'string' ? req.query.name.trim() : ''
  const latitude = readCoordinate(req.query.latitude, 90)
  const longitude = readCoordinate(req.query.longitude, 180)
  if (!name || name.length > MAX_SHARED_PLACE_NAME_LENGTH || latitude === null || longitude === null) {
    return res.status(400).json({ error: '장소명과 좌표를 확인해 주세요.' })
  }

  const appKey = process.env.TMAP_APP_KEY
  if (!appKey) return res.status(503).json({ error: '장소 정보를 불러올 수 없어요.' })

  try {
    const { data } = await axios.get<{ searchPoiInfo?: TmapPoiResponse }>(
      'https://apis.openapi.sk.com/tmap/pois',
      {
        headers: { appkey: appKey },
        // 검색 범위와 후보 수는 서버에서 고정한다.
        params: {
          version: 1,
          searchKeyword: name,
          searchType: 'all',
          centerLon: longitude,
          centerLat: latitude,
          radius: 1,
          count: 10,
          searchtypCd: 'R',
          reqCoordType: 'WGS84GEO',
          resCoordType: 'WGS84GEO',
        },
        timeout: 5000,
      },
    )

    const candidates = data.searchPoiInfo?.pois?.poi
    const place = findSharedPlace(Array.isArray(candidates) ? candidates : [], name, {
      latitude,
      longitude,
    })
    if (!place) return res.status(404).json({ error: '일치하는 장소를 찾지 못했어요.' })

    const details: SharedPlaceDetails = {
      name: place.name,
      category: place.middleBizName || '',
      phone: place.telNo || '',
      address: place.newAddressList?.newAddress?.[0]?.fullAddressRoad ||
        [place.upperAddrName, place.middleAddrName, place.lowerAddrName, place.detailAddrName]
          .filter(Boolean).join(' '),
    }

    return res.status(200).json(details)
  } catch {
    return res.status(502).json({ error: '장소 정보를 불러올 수 없어요.' })
  }
}
