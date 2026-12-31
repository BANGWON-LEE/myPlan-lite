'use client'

import RoutePlace from './RoutePlace'
import RouteHeader from './RouteHeader'
import React, { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import RoutePermissionGate from './RoutePermissionGate'
import type {
  BusStopArrivalsReady,
  PositionType,
  TmapPoiItem,
} from '@/types/placeType'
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
    busStop: [],
    subwayStation: [],
    restaurant: [],
    cafe: [],
  })
  const [shareSnapshot, setShareSnapshot] = useState<{
    points: RoutePoint[]
    geometry: SharedRouteGeometry
  } | null>(null)
  const [arrivalsReadyStop, setArrivalsReadyStop] =
    useState<BusStopArrivalsReady | null>(null)
  const searchParams = useSearchParams()
  const routeSearchKey = searchParams?.toString()
  const queryTime = searchParams?.get('time') ?? ''
  const startLat = searchParams?.get('startLat') ?? null
  const startLng = searchParams?.get('startLng') ?? null
  const fixedStart = useMemo(
    () => readFixedStart(startLat, startLng),
    [startLat, startLng],
  )
  const invalidStart = (startLat !== null || startLng !== null) && !fixedStart

  const bankIdx = useRoutePlaceIdxStore(state => state.bankIdx)
  const hospitalIdx = useRoutePlaceIdxStore(state => state.hospitalIdx)
  const pharmacyIdx = useRoutePlaceIdxStore(state => state.pharmacyIdx)
  const shoppingIdx = useRoutePlaceIdxStore(state => state.shoppingIdx)
  const parkingIdx = useRoutePlaceIdxStore(state => state.parkingIdx)
  const toiletIdx = useRoutePlaceIdxStore(state => state.toiletIdx)
  const busStopIdx = useRoutePlaceIdxStore(state => state.busStopIdx)
  const setBusStopIdx = useRoutePlaceIdxStore(state => state.setBusStopIdx)
  const subwayStationIdx = useRoutePlaceIdxStore(
    state => state.subwayStationIdx,
  )
  const restaurantIdx = useRoutePlaceIdxStore(state => state.restaurantIdx)
  const cafeIdx = useRoutePlaceIdxStore(state => state.cafeIdx)

  // 새 경로 화면에서는 이전에 선택한 정류소 인덱스를 초기 경로에 사용하지 않는다.
  useEffect(() => {
    setBusStopIdx(0)
    // setArrivalsReadyStop(null)
  }, [routeSearchKey, setBusStopIdx])

  const routePlaceIndexes = useMemo(
    () => ({
      bank: bankIdx,
      hospital: hospitalIdx,
      pharmacy: pharmacyIdx,
      shopping: shoppingIdx,
      parking: parkingIdx,
      // touristSpot: touristSpotIdx,
      toilet: toiletIdx,
      busStop: busStopIdx,
      subwayStation: subwayStationIdx,
      restaurant: restaurantIdx,
      cafe: cafeIdx,
    }),
    [
      bankIdx,
      hospitalIdx,
      pharmacyIdx,
      shoppingIdx,
      parkingIdx,
      toiletIdx,
      busStopIdx,
      subwayStationIdx,
      restaurantIdx,
      cafeIdx,
    ],
  )

  const queryPurposes = useMemo(
    () =>
      // 기존 링크의 쉼표 구분 값과 이전 화장실 카테고리 이름을 처리한다.
      (searchParams?.getAll('purposes') ?? [])
        .flatMap(formatStringToArray)
        .map(purpose => purpose.replace(/^공중(?=화장실$)/, ''))
        .filter(Boolean),
    [searchParams],
  )

  const selectedRoutePoints = useMemo(
    () => getSelectedRoutePoints(queryPurposes, routeList, routePlaceIndexes),
    [queryPurposes, routeList, routePlaceIndexes],
  )

  function renderRoute(position: PositionType | GeolocationPosition) {
    return (
      <div className="relative w-full">
        <RouteMap
          position={position}
          selectedRoutePoints={selectedRoutePoints}
          onShareGeometry={setShareSnapshot}
          busStops={routeList.busStop}
          busStopForBearing={
            arrivalsReadyStop?.stopId === routeList.busStop[busStopIdx]?.id
              ? arrivalsReadyStop?.tagoStop
              : undefined
          }
        />
        <RoutePlace
          key={routeSearchKey}
          position={position}
          queryPurposes={queryPurposes}
          queryTime={queryTime}
          setRouteList={setRouteList}
          selectedRoutePoints={selectedRoutePoints}
          onBusStopArrivalsReady={setArrivalsReadyStop}
        />
      </div>
    )
  }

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
      {invalidStart && (
        <p role="alert" className="p-4 text-center text-gray-700">
          출발 장소 좌표를 확인할 수 없어요. 출발 장소를 다시 선택해 주세요.
        </p>
      )}
      {fixedStart ? (
        renderRoute(fixedStart)
      ) : (
        <RoutePermissionGate>{renderRoute}</RoutePermissionGate>
      )}
    </>
  )
}

function readFixedStart(
  latitude: string | null,
  longitude: string | null,
): PositionType | null {
  if (!latitude?.trim() || !longitude?.trim()) return null

  const lat = Number(latitude)
  const lng = Number(longitude)
  if (
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  )
    return null

  return { coords: { latitude: lat, longitude: lng } }
}
