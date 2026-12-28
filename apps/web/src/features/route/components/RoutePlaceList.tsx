'use client'

import { RoutePlaceBtn } from '@/features/ui/RoutePlaceBtn/RoutePlaceBtn'
import { useRoutePlaceBtn } from '@/features/ui/RoutePlaceBtn/RoutePlaceBtn.logic'
import { StatLabel } from '@/share/components/Text'
import type { BusStopArrivalsReady, TmapPoiItem } from '@/types/placeType'
import { useEffect } from 'react'
import RoutePlaceCardDetails from './RoutePlaceCardDetails'
import { RoutePlaceCardHeading } from './RoutePlaceCard'
import { useBusArrivals, useBusStop } from '../api/api'

export default function RoutePlaceList(props: {
  index: number
  place: { key: string; list: TmapPoiItem | null }
  groupedStopNumber?: number
  busStopSelected: boolean
  onBusStopSelect: () => void
  onBusStopArrivalsReady: (selection: BusStopArrivalsReady) => void
}) {
  const { index, place, onBusStopArrivalsReady } = props

  const routePlaceBtn = useRoutePlaceBtn(index, place)

  const isBusStop = place.key === 'busStop'
  const isGrouped = props.groupedStopNumber !== undefined
  const showArrivals = isBusStop && props.busStopSelected

  // TMAP 장소 중심 좌표를 우선 사용하고, 없으면 입구 또는 경로 좌표를 사용한다.
  const latitude = place.list?.noorLat || place.list?.frontLat || place.list?.pnsLat
  const longitude = place.list?.noorLon || place.list?.frontLon || place.list?.pnsLon
  // TAGO 검색 결과에 정류소 ID가 있으면 도착 조회에 바로 사용한다. 이전 데이터는 좌표로 매칭한다.
  const tagoStop = place.list?.tagoStop
  const busStop = useBusStop(latitude, longitude, showArrivals && !tagoStop)
  const stop = tagoStop ?? busStop.data
  const arrivals = useBusArrivals(stop, showArrivals)
  const stopId = place.list?.id
  const arrivalsReady = showArrivals && arrivals.isSuccess && !arrivals.isFetching
    && arrivals.data !== null && !arrivals.data.timedOut

  // 도착 예측이 0건이어도 응답을 받았으면 지도 방향 조회를 시작한다.
  useEffect(() => {
    if (arrivalsReady && stopId && stop) {
      onBusStopArrivalsReady({ stopId, tagoStop: stop })
    }
  }, [arrivalsReady, stopId, stop, onBusStopArrivalsReady])

  function handleClick() {
    routePlaceBtn.onClick()
    if (!isBusStop) return
    props.onBusStopSelect()
    // 이미 선택된 정류장을 다시 누르면 최신 도착 정보를 조회한다.
    if (showArrivals && stop) void arrivals.refetch({ cancelRefetch: false })
    if (!tagoStop && busStop.isError) void busStop.refetch({ cancelRefetch: false })
  }

  const distanceMeters = Math.round(Number(place.list?.radius || 0) * 1000)
  const layout = isGrouped
    ? `w-full border-t border-slate-100 ${showArrivals ? 'bg-indigo-50' : ''}`
    : isBusStop ? 'grid h-80 w-full grid-rows-[auto_minmax(0,1fr)]' : 'w-full'

  return (
    <div className={layout}>
      <RoutePlaceBtn {...routePlaceBtn} onClick={handleClick}>
        <div className={isBusStop ? 'flex w-full' : 'flex w-3/4'}>
          <div className="flex-1 p-4">
            <div className="flex w-full items-start justify-between mb-2">
              <div className="w-full grid text-left">
                <RoutePlaceCardHeading index={index}>
                  {isGrouped ? `정류장 ${tagoStop?.stopNumber ?? props.groupedStopNumber}` : place.list?.name}
                </RoutePlaceCardHeading>
                <StatLabel>{place.list?.middleBizName}</StatLabel>
              </div>
            </div>
            <RoutePlaceCardDetails
              phone={place.list?.telNo}
              address={place.list?.newAddressList?.newAddress?.[0]?.fullAddressRoad}
              distanceMeters={distanceMeters}
            />
          </div>
        </div>
      </RoutePlaceBtn>
      {isBusStop && (!isGrouped || showArrivals) && (
        <section className="max-h-52 overflow-y-auto border-t border-slate-100 px-4 py-3" aria-live="polite">
          {!isGrouped && (
            <p className="mb-2 text-xs text-gray-600">
              지도 데이터 제공 범위에 따라 운영 중인 일부 정류장이 검색 결과에 표시되지 않을 수 있어요.
            </p>
          )}
          <h4 className="mb-2 text-sm font-semibold text-gray-900">실시간 버스 도착</h4>
          {!showArrivals ? (
            <p className="text-sm text-gray-600">해당 정류장을 선택하시면 버스 정보를 보실 수 있습니다.</p>
          ) : busStop.isFetching || arrivals.isFetching ? (
            <p className="text-sm text-gray-600">도착 정보를 불러오는 중입니다.</p>
          ) : busStop.isError || arrivals.isError ? (
            <p className="text-sm text-gray-600">도착 정보를 불러오지 못했습니다.</p>
          ) : arrivals.data?.arrivals.length ? (
            <ul className="space-y-2">
              {arrivals.data.arrivals.map(({ route, seconds }, index) => (
                <li key={`${route}-${index}`} className="flex justify-between gap-3 text-sm">
                  <span className="font-semibold text-gray-900">{route}번</span>
                  <span className="shrink-0 text-indigo-700">
                    {seconds < 60 ? '곧 도착' : `약 ${Math.floor(seconds / 60)}분 후`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-600">도착 예정인 버스가 없습니다.</p>
          )}
        </section>
      )}
    </div>
  )
}
