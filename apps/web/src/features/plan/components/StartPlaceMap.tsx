'use client'

import { useEffect, useId, useState } from 'react'
import MapScript from '@/features/platform/map/MapScript'
import type { PlaceSearchResult } from '@/types/placeType'

const PLACE_ZOOM = 16

export default function StartPlaceMap({ place }: { place?: PlaceSearchResult }) {
  // MapScript가 이 화면의 지도 요소를 찾을 수 있도록 고유 ID를 전달한다.
  const containerId = useId()
  const [map, setMap] = useState<naver.maps.Map | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // SDK 초기화와 장소 검색 중 어느 쪽이 먼저 끝나도, 둘 다 준비되면 지도에 표시한다.
    if (!map || !place) return

    const position = new naver.maps.LatLng(place.latitude, place.longitude)
    map.updateBy(position, PLACE_ZOOM)
    const marker = new naver.maps.Marker({ map, position, title: place.name })

    // 표시하는 장소가 바뀌거나 검색 화면을 닫으면 이 마커를 지도에서 제거한다.
    return () => marker.setMap(null)
  }, [map, place])

  if (failed || !process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID) {
    return (
      <p
        role="status"
        className="flex h-96 items-center justify-center rounded-xl bg-gray-100 p-4 pt-32 text-center text-sm text-gray-600"
      >
        지도를 불러올 수 없어요.
      </p>
    )
  }

  return (
    <>
      <MapScript
        containerId={containerId}
        onMapChange={setMap}
        onError={() => setFailed(true)}
      />
      <div
        id={containerId}
        role="region"
        aria-label="출발 장소 지도"
        className="relative z-0 h-96 overflow-hidden rounded-xl bg-gray-100"
      />
    </>
  )
}
