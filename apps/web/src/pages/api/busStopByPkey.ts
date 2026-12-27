import { getTmapStopByPkey } from '@/util/bus/tmapStop'
import { handleTossCors } from '@/util/common/tossCors'
import type { NextApiRequest, NextApiResponse } from 'next'

// 주변 검색 결과에 없는 TMAP pkey의 좌표를 상세 조회로 찾는다.
export default async function busStopByPkey(req: NextApiRequest, res: NextApiResponse) {
  if (handleTossCors(req, res, 'GET')) return
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }

  const { pkey } = req.query
  if (typeof pkey !== 'string' || !/^\d+$/.test(pkey)) return res.status(400).end()
  const appkey = process.env.TMAP_APP_KEY
  if (!appkey) return res.status(503).end()

  try {
    const point = await getTmapStopByPkey(appkey, pkey)
    return point ? res.status(200).json(point) : res.status(404).end()
  } catch {
    return res.status(502).end()
  }
}
