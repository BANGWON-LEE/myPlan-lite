'use client'
import type { TmapPoiItem } from '@/types/placeType'
import MapScript from '@/features/platform/map/MapScript'
import { useMapReadyStore, useMapStore } from '@/stores/useRouteStore'
import { RouteMapProps, RoutePoint, WalkArgType } from '@/types/routeType'
import {
  calibratePosition,
  CalibrationState,
  LocationSample,
} from '@/util/location/calibration'
import { savePositionToStorage } from '@/util/storage/positionStorage'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { RoutePlatformContext } from '@/features/platform/RoutePlatform'
import LoadingSpin from './LoadingSpin'
import {
  drawPolyline,
  getDrawMyMarker,
  getDrawRouteMarker,
  getOrderedRouteColor,
} from '../containers/drawRouteContainer'
import { useBusStopBearings, useWalkQuery } from '../api/api'
import type { SharedRouteGeometry } from '../share/sharedRoute'

type RouteMapWithShareProps = RouteMapProps & {
  busStops: TmapPoiItem[]
  busStopForBearing?: RoutePoint['tagoStop']
  onShareGeometry: (
    snapshot: {
      points: RoutePoint[]
      geometry: SharedRouteGeometry
    } | null,
  ) => void
}

export default function RouteMap({
  position,
  selectedRoutePoints,
  onShareGeometry,
  busStopForBearing,
  busStops,
}: RouteMapWithShareProps) {
  const devicePosition = 'timestamp' in position ? position : null

  useEffect(() => {
    if (devicePosition) savePositionToStorage(devicePosition)
  }, [devicePosition])

  const map = useMapStore(state => state.map)
  const setMap = useMapStore(state => state.setMap)
  const isMapLoadReady = useMapReadyStore(state => state.isMapReady)

  const isMapReady = isMapLoadReady && position

  const [errorMesage, setErrorMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const platform = useContext(RoutePlatformContext)
  const placeMarkersRef = useRef<naver.maps.Marker>(null)
  // 위치 보정은 이전 샘플과 좌표를 기준으로 계산하므로 watchPosition 생명주기 동안 상태를 유지한다.
  const calibrationStateRef = useRef<CalibrationState | null>(null)

  useEffect(() => {
    if (!isMapReady || !map || !devicePosition) return

    const onPosition: PositionCallback = pos => {
      // 브라우저 원본 좌표를 보정 모듈이 쓰는 공통 샘플 형태로 변환한다.
      const currentPosition: LocationSample = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
        timestamp: pos.timestamp,
      }
      // auto 모드는 최근 샘플 속도를 보고 도보/주행 보정 강도를 자동으로 고른다.
      const calibrated = calibratePosition(
        currentPosition,
        calibrationStateRef.current,
        { mode: 'auto' },
      )
      calibrationStateRef.current = calibrated.state

      const movingPoint = {
        x: calibrated.coordinate.longitude,
        y: calibrated.coordinate.latitude,
        name: '현재 위치',
      }

      placeMarkersRef.current?.setPosition(
        new naver.maps.LatLng(movingPoint.y, movingPoint.x),
      )
    }
    const onError = (err: { message: string }) => {
      setErrorMessage(
        '현재 위치를 가져오는 데 실패했습니다. 위치 권한을 확인해주세요.' +
          err.message,
      )
    }
    const stopWatching = platform
      ? platform.watchPosition(onPosition, onError)
      : watchBrowserPosition(onPosition, onError)

    return () => {
      stopWatching()
      // 감시가 종료되면 다음 시작 위치가 이전 이동 상태의 영향을 받지 않도록 초기화한다.
      calibrationStateRef.current = null
    }
  }, [isMapReady, map, devicePosition, platform])

  function toggleDisabled(state: boolean) {
    setIsLoading(state)
  }

  const placePolyPathRef = useRef<naver.maps.Polyline[] | undefined | null>([])
  const placePolyMarkersRef = useRef<naver.maps.Marker[] | undefined | null>([])

  // 화면에 표시된 도보 경로를 계산할 때 사용한 출발 좌표를 공유한다.
  const getStartPosition = useMemo(
    () => ({
      x: position.coords.longitude,
      y: position.coords.latitude,
      name: devicePosition ? '현재 위치' : '선택한 출발지',
    }),
    [position.coords.longitude, position.coords.latitude, devicePosition],
  )

  const { data: walkingPath, isPlaceholderData } = useWalkQuery({
    selectedRoutePoints,
    getStartPosition,
  })

  const busStopBearings = useBusStopBearings(selectedRoutePoints, busStopForBearing, busStops)

  useEffect(() => {
    // 새 장소를 조회하는 동안 이전 결과가 남을 수 있으므로 현재 출발점과 장소에 해당하는 경로만 공유한다.
    const paths = walkingPath?.path
    if (
      isPlaceholderData ||
      !paths ||
      paths.length !== selectedRoutePoints.length ||
      !paths.every(path => Array.isArray(path) && path.length >= 2)
    ) {
      onShareGeometry(null)
      return
    }

    onShareGeometry({
      points: selectedRoutePoints,
      geometry: { start: getStartPosition, paths },
    })
    return () => onShareGeometry(null)
  }, [
    getStartPosition,
    isPlaceholderData,
    onShareGeometry,
    selectedRoutePoints,
    walkingPath,
  ])

  async function drawRouteByPoints({ map, selectedRoutePoints }: WalkArgType) {
    if (isPlaceholderData || walkingPath === undefined) return

    const polylineArr = [] as naver.maps.Polyline[]
    const lineMarkersArr = [] as naver.maps.Marker[]

    for (const [index, goalPoint] of selectedRoutePoints.entries()) {
      const polyline = drawPolyline(
        map,
        walkingPath.path[index],
        getOrderedRouteColor(index),
      )
      polylineArr.push(polyline)

      const marker = getDrawRouteMarker(
        map,
        goalPoint,
        `${index + 1}. ${goalPoint.name}`,
        index + 1,
        busStopBearings[index],
      )
      lineMarkersArr.push(marker)
    }

    return { polylines: polylineArr, markers: lineMarkersArr }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!isMapLoadReady) return
    if (!map) return
    if (selectedRoutePoints.length === 0) return
    let cancelled = false
    let currentPosiMarker: naver.maps.Marker | null = null
    const drawRoute = async () => {
      toggleDisabled(true)
      try {
        placePolyPathRef.current?.forEach(polyline => {
          polyline.setMap(null)
        })
        placePolyPathRef.current = []

        placePolyMarkersRef.current?.forEach(marker => {
          marker.setMap(null)
        })
        placePolyMarkersRef.current = []

        placeMarkersRef.current?.setMap(null)
        placeMarkersRef.current = null

        if (map) {
          map.setCenter(
            new naver.maps.LatLng(getStartPosition.y, getStartPosition.x),
          )

          currentPosiMarker = getDrawMyMarker(
            map,
            getStartPosition,
            getStartPosition.name,
          )

          placeMarkersRef.current = currentPosiMarker

          const polyline = await drawRouteByPoints({
            map,
            selectedRoutePoints,
            getStartPosition,
          })

          placePolyPathRef.current = polyline?.polylines
          placePolyMarkersRef.current = polyline?.markers
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    drawRoute()
    return () => {
      cancelled = true

      currentPosiMarker?.setMap(null)

      if (placeMarkersRef.current === currentPosiMarker) {
        placeMarkersRef.current = null
      }
    }
  }, [
    map,
    position,
    selectedRoutePoints,
    isMapLoadReady,
    getStartPosition,
    walkingPath,
    isPlaceholderData,
    busStopBearings,
  ])

  return (
    <>
      <div className="relative h-64 bg-gradient-to-br from-blue-100 to-indigo-100">
        <MapScript containerId="map" position={position} onMapChange={setMap} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div id="map" className="w-full h-full"></div>
        </div>
        <div>
          <p>{errorMesage}</p>
        </div>
      </div>
      <LoadingSpin isLoading={isLoading} />
    </>
  )
}

function watchBrowserPosition(
  onPosition: PositionCallback,
  onError: PositionErrorCallback,
) {
  const id = navigator.geolocation.watchPosition(onPosition, onError, {
    enableHighAccuracy: true,
    maximumAge: 4000,
    timeout: 800,
  })
  return () => navigator.geolocation.clearWatch(id)
}
