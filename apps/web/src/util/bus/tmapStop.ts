import axios from 'axios'

type PoiDetails = {
  name?: string
  frontlon?: string | number
  frontlat?: string | number
  lon?: string | number
  lat?: string | number
}

// TMAP의 POI 식별자로 입구 좌표를 우선 조회하고, 없으면 중심 좌표를 사용한다.
export async function getTmapStopByPkey(appkey: string, pkey: string) {
  const { data, status } = await axios.get<{ poiDetailInfo?: PoiDetails }>(
    `https://apis.openapi.sk.com/tmap/pois/${pkey}`,
    {
      headers: { appkey, Accept: 'application/json' },
      params: { version: 1, findOption: 'key', resCoordType: 'WGS84GEO' },
      timeout: 5000,
      validateStatus: status => status === 200 || status === 204 || status === 404,
    },
  )
  const poi = status === 200 ? data.poiDetailInfo : undefined
  if (!poi) return undefined

  for (const [longitude, latitude] of [[poi.frontlon, poi.frontlat], [poi.lon, poi.lat]]) {
    if (!String(longitude ?? '').trim() || !String(latitude ?? '').trim()) continue
    const x = Number(longitude)
    const y = Number(latitude)
    if (Math.abs(x) <= 180 && Math.abs(y) <= 90) {
      return { x, y, name: poi.name || '다음 정류장 후보' }
    }
  }
  return undefined
}
