'use client'

import RoutePlace from './RoutePlace'
import RouteHeader from './RouteHeader'
import React, { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import RoutePermissionGate from './RoutePermissionGate'
import { TmapPoiItem } from '@/types/placeType'
import { useRoutePlaceIdxStore } from '@/stores/useRouteStore'
import { getSelectedRoutePoints } from '../containers/drawRouteContainer'
import { RouteCategoryKey, RoutePoint } from '@/types/routeType'
import { useSearchParams } from 'next/navigation'
import { formatStringToArray } from '@/util/common/common'

import type { SharedRouteGeometry } from '../share/sharedRoute'

const RouteMap = dynamic(() => import('./RouteMap'), {
  ssr: false,
})

export default function RouteCombined() {
  const [routeList, setRouteList] = useState<
    Record<RouteCategoryKey, TmapPoiItem[]>
  >({
    bank: [],
    hospital: [],
    pharmacy: [],
    shopping: [],
    parking: [],
    toilet: [],
  })
  const [shareSnapshot, setShareSnapshot] = useState<{
    points: RoutePoint[]
    geometry: SharedRouteGeometry
  } | null>(null)
  const searchParams = useSearchParams()
  const queryTime = searchParams?.get('time') ?? ''

  const bankIdx = useRoutePlaceIdxStore(state => state.bankIdx)
  const hospitalIdx = useRoutePlaceIdxStore(state => state.hospitalIdx)
  const pharmacyIdx = useRoutePlaceIdxStore(state => state.pharmacyIdx)
  const shoppingIdx = useRoutePlaceIdxStore(state => state.shoppingIdx)
  const parkingIdx = useRoutePlaceIdxStore(state => state.parkingIdx)
  const toiletIdx = useRoutePlaceIdxStore(state => state.toiletIdx)

  const routePlaceIndexes = useMemo(
    () => ({
      bank: bankIdx,
      hospital: hospitalIdx,
      pharmacy: pharmacyIdx,
      shopping: shoppingIdx,
      parking: parkingIdx,
      // touristSpot: touristSpotIdx,
      toilet: toiletIdx,
    }),
    [bankIdx, hospitalIdx, pharmacyIdx, shoppingIdx, parkingIdx, toiletIdx],
  )

  const queryPurposes = useMemo(
    () =>
      // 기존 링크의 쉼표 구분 값도 배열로 읽는다.
      (searchParams?.getAll('purposes') ?? [])
        .flatMap(formatStringToArray)
        .filter(Boolean),
    [searchParams],
  )

  const selectedRoutePoints = useMemo(
    () => getSelectedRoutePoints(queryPurposes, routeList, routePlaceIndexes),
    [queryPurposes, routeList, routePlaceIndexes],
  )

  return (
    <>
      <RouteHeader
        sharePoints={selectedRoutePoints}
        shareGeometry={
          shareSnapshot?.points === selectedRoutePoints
            ? shareSnapshot.geometry
            : undefined
        }
      />
      <RoutePermissionGate>
        {position => (
          <div className="relative w-full">
            <RouteMap
              position={position}
              selectedRoutePoints={selectedRoutePoints}
              onShareGeometry={setShareSnapshot}
            />
            <RoutePlace
              position={position}
              queryPurposes={queryPurposes}
              queryTime={queryTime}
              routeList={routeList}
              setRouteList={setRouteList}
              routePlaceIndexes={routePlaceIndexes}
              selectedRoutePoints={selectedRoutePoints}
            />
          </div>
        )}
      </RoutePermissionGate>
    </>
  )
}
