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

// URL에서 받은 출발지 좌표를 검증하고, 경로 검색이 사용하는 좌표 객체로 변환한다.
function readFixedStart(
  latitude: string | null,
  longitude: string | null,
): PositionType | null {
  // 좌표가 하나라도 없거나 공백이면 출발점을 만들 수 없다.
  // 빈 문자열을 Number()에 넘기면 0이 되므로 숫자로 바꾸기 전에 확인한다.
  if (!latitude?.trim() || !longitude?.trim()) return null

  const lat = Number(latitude)
  const lng = Number(longitude)
  // 숫자로 바꿀 수 없는 값(NaN)이나 무한대이면 true를 반환한다.
  const checkFinite = (coord: number) => !Number.isFinite(coord)
  // 좌표가 -limit보다 작거나 limit보다 크면 true를 반환한다.
  const exceedsCoordinateLimit = (coord: number, limit: number) => Math.abs(coord) > limit

  // 위도는 적도(0°)에서 남극(-90°)과 북극(90°)까지의 각도다.
  // 경도는 본초 자오선(0°)을 기준으로 서쪽 -180°부터 동쪽 180°까지다.
  // Math.abs()는 부호를 뗀 크기를 돌려준다. 예를 들어 -91과 91은
  // 모두 91이므로 위도 범위를 벗어난다. -90과 90은 경계값으로 허용한다.
  if (
    checkFinite(lat) ||
    exceedsCoordinateLimit(lat, 90) ||
    checkFinite(lng) ||
    exceedsCoordinateLimit(lng, 180)
  )
    return null

  // 숫자 좌표를 GPS 위치와 같은 coords 구조로 넘겨 경로 화면에서 함께 사용한다.
  return { coords: { latitude: lat, longitude: lng } }
}
