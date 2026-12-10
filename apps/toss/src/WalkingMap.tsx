import { useEffect, useRef, useState } from 'react'
import type { SharedRouteGeometry, SharedRouteStop } from '@/features/route/share/sharedRoute'

let mapLoader: Promise<void> | undefined

function loadMap() {
  if (window.naver?.maps?.Map) return Promise.resolve()
  const key = import.meta.env.VITE_NAVER_MAP_CLIENT_ID
  if (!key) return Promise.reject(new Error('네이버 지도 키가 설정되지 않았어요.'))
  if (!mapLoader) {
    mapLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(key)}`
      script.onload = () => {
        if (window.naver?.maps?.Map) resolve()
        else reject(new Error('네이버 지도 SDK를 초기화하지 못했어요.'))
      }
      script.onerror = () => reject(new Error('지도를 불러오지 못했어요.'))
      document.head.appendChild(script)
    })
  }
  return mapLoader
}

export default function WalkingMap({
  points,
  geometry,
}: {
  points: SharedRouteStop[]
  geometry: SharedRouteGeometry
}) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let disposed = false
    let map: naver.maps.Map | undefined

    loadMap().then(() => {
      if (disposed || !container.current) return
      const start = new naver.maps.LatLng(geometry.start.y, geometry.start.x)
      map = new naver.maps.Map(container.current, { center: start, zoom: 16 })
      const bounds = new naver.maps.LatLngBounds(start, start)
      new naver.maps.Marker({ position: start, map, title: '출발 위치' })
      for (const point of points) {
        const position = new naver.maps.LatLng(point.y, point.x)
        new naver.maps.Marker({ position, map, title: point.name })
        bounds.extend(position)
      }
      for (const segment of geometry.paths) {
        const path = segment.map(([x, y]) => new naver.maps.LatLng(y, x))
        path.forEach(position => bounds.extend(position))
        new naver.maps.Polyline({ map, path, strokeColor: '#3182f6', strokeWeight: 5 })
      }
      map.fitBounds(bounds, { top: 32, bottom: 32, left: 32, right: 32 })
    }).catch(() => {
      if (!disposed) setFailed(true)
    })

    return () => {
      disposed = true
      map?.destroy()
    }
  }, [points, geometry])

  return failed
    ? <p role="status">지도를 불러오지 못했어요. 아래에서 장소 목록을 확인해 주세요.</p>
    : <div className="map" ref={container} aria-label="도보 경로 지도" />
}
