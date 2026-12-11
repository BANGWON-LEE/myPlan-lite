'use client'

import type { PositionType } from '@/types/placeType'
import { DEFAULT_MAP_ZOOM } from '@/util/map/mapFunctions'
import Script from 'next/script'
import { useEffect, useState } from 'react'

const clientId = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID

export default function MapScript({
  containerId,
  position,
  onMapChange,
  onError,
}: {
  containerId: string
  position?: PositionType | null
  onMapChange: (map: naver.maps.Map | null) => void
  onError?: () => void
}) {
  const [initialPosition] = useState(position)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!ready) return
    const container = document.getElementById(containerId)
    if (!container) return

    const map = new naver.maps.Map(container, {
      center: new naver.maps.LatLng(
        initialPosition?.coords.latitude ?? 37.5665,
        initialPosition?.coords.longitude ?? 126.978,
      ),
      zoom: DEFAULT_MAP_ZOOM,
      mapTypeId: naver.maps.MapTypeId.NORMAL,
    })
    onMapChange(map)
    return () => {
      onMapChange(null)
      map.destroy()
    }
  }, [containerId, initialPosition, onMapChange, ready])

  if (!clientId) return null

  return (
    <Script
      src={`https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${clientId}&submodules=geocoder`}
      onReady={() => {
        if (typeof naver !== 'undefined' && naver.maps?.Map) setReady(true)
        else onError?.()
      }}
      onError={onError}
    />
  )
}
