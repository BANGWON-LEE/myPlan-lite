'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import {
  drawPolyline,
  getDrawMyMarker,
  getDrawRouteMarker,
  getOrderedRouteColor,
} from '../containers/drawRouteContainer'
import type { SharedRouteGeometry, SharedRouteStop } from './sharedRoute'

export default function SharedRouteMap({
  points,
  geometry,
}: {
  points: SharedRouteStop[]
  geometry: SharedRouteGeometry | null
}) {
  const container = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!ready || !container.current || typeof naver === 'undefined') return
    const positions = points.map(point => new naver.maps.LatLng(point.y, point.x))
    if (geometry) {
      positions.push(new naver.maps.LatLng(geometry.start.y, geometry.start.x))
      for (const path of geometry.paths) {
        for (const [x, y] of path) positions.push(new naver.maps.LatLng(y, x))
      }
    }
    const map = new naver.maps.Map(container.current, {
      center: positions[0],
      zoom: 15,
    })
    const markers = points.map((point, index) =>
      getDrawRouteMarker(map, { ...point, name: '' }, String(index + 1), index + 1),
    )

    const startMarker = geometry && getDrawMyMarker(map, { ...geometry.start, name: '출발 위치' }, '출발 위치')
    // 링크에 들어 있는 도보 경로선을 그리므로 TMAP 경로 API를 다시 호출하지 않는다.
    const polylines = geometry?.paths.map((path, index) =>
      drawPolyline(map, path, getOrderedRouteColor(index)),
    )

    // 출발점, 방문 장소, 경로선이 한 화면에 들어오도록 지도 범위를 맞춘다.
    if (positions.some(position => !position.equals(positions[0]))) {
      const bounds = new naver.maps.LatLngBounds(positions[0], positions[0])
      positions.forEach(position => bounds.extend(position))
      map.fitBounds(bounds, { top: 32, right: 32, bottom: 32, left: 32 })
    }

    return () => {
      markers.forEach(marker => marker.setMap(null))
      startMarker?.setMap(null)
      polylines?.forEach(polyline => polyline.setMap(null))
      map.destroy()
    }
  }, [ready, points, geometry])

  if (failed || !process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID) {
    return <p className="text-sm text-gray-600">지도를 불러올 수 없어요.</p>
  }

  return (
    <>
      <Script
        src={`https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID}&submodules=geocoder`}
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={container} className="h-64 rounded-xl bg-gray-100" />
    </>
  )
}
