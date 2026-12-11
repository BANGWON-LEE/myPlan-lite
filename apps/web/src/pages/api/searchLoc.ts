import { handleTossCors } from '@/util/common/tossCors'
import { setResListCnt } from '@/util/route/RouteFunctions'
import axios from 'axios'
import { NextApiRequest, NextApiResponse } from 'next'

export default async function getSearchLoc(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (handleTossCors(req, res, 'GET')) return

  const { latitude, longitude, purpose, time } = req.query
  const headers = { appkey: process.env.TMAP_APP_KEY }
  const categories = purpose === '지하철역' ? '지하철' : purpose === '버스정류장' ? purpose : undefined
  const params = {
    version: 1,
    centerLon: longitude,
    centerLat: latitude,
    radius: time,
    count: setResListCnt(time as string),
    ...(categories
      ? { categories, sort: 'distance' }
      : { searchKeyword: purpose, searchType: 'all', searchtypCd: 'R' }),
  }

  const result = await axios.get(
    categories
      ? 'https://apis.openapi.sk.com/tmap/pois/search/around'
      : 'https://apis.openapi.sk.com/tmap/pois',
    { headers, params },
  )

  return res.status(200).json(result.status === 204 ? {} : result.data)
}

// 추천 경로 알려주기 (가까운 순, default)
// 현재 위치에서 가장 가까운 장소 값을 가져옴 --> 여기서 걷는 경로를 통해 polyLine 그리기
// 추가적으로 다른 목적이 더 있다면 해당 장소에서 또 가까운 장소를 추천 --> polyLine 그리기
