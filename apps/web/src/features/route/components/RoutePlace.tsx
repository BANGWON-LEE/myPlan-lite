'use client'
import LoadingScreen from '@/features/loading/components/LoadingScreen'
import { useMapReadyStore } from '@/stores/useRouteStore'
import { RoutePlaceProps, TmapPoiItem } from '@/types/placeType'
import { RouteCategoryKey } from '@/types/routeType'
import {
  addValueByCategory,
  filterApiData,
  formatResult,
} from '@/util/common/common'
import { PURPOSE_TO_CATEGORY_KEY } from '@/data/constant'
import { RoutePlaceArrow, RoutePlaceCard } from './RoutePlaceCard'
import React, { useEffect, useMemo, useState } from 'react'
import { usePlaceQuery } from '../api/api'
import { isPlaceSearchServerError } from '../api/getMyRouteList'
import RoutePlaceList from './RoutePlaceList'

// 이름이 같은 버스 정류장을 카드 하나로 묶고 각 정류장의 원래 목록 인덱스를 유지한다.
function groupRoutePlaces(items: TmapPoiItem[], groupBusStops: boolean) {
  const groups = new Map<string, { item: TmapPoiItem; index: number }[]>()
  items.forEach((item, index) => {
    const name = item.name.trim()
    const key = groupBusStops && name ? `stop:${name}` : `place:${index}`
    const group = groups.get(key)
    if (group) group.push({ item, index })
    else groups.set(key, [{ item, index }])
  })
  return [...groups.entries()]
}

export default function RoutePlace({
  position,
  queryPurposes,
  queryTime,
  setRouteList,
  onBusStopArrivalsReady,
}: RoutePlaceProps) {
  const [selectedBusStop, setSelectedBusStop] = useState<string>()
  const isMapLoadReady = useMapReadyStore(state => state.isMapReady)

  const setIsMapLoadReady = useMapReadyStore(state => state.setIsMapReady)

  const {
    data: placeList,
    error,
    isError,
    isPlaceholderData,
  } = usePlaceQuery({
    position,
    queryPurposes,
    queryTime,
  })

  const categoryLists = useMemo(() => {
    if (!placeList || isPlaceholderData) return null

    const filtered = filterApiData(placeList, queryPurposes)
    const lists: Record<RouteCategoryKey, TmapPoiItem[]> = {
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
    }

    addValueByCategory(lists, formatResult(queryPurposes, filtered))
    return lists
  }, [placeList, isPlaceholderData, queryPurposes])

  useEffect(() => {
    if (categoryLists) setRouteList(categoryLists)
  }, [categoryLists, setRouteList])

  const routeArr = queryPurposes.flatMap((purpose, index) => {
    const key = PURPOSE_TO_CATEGORY_KEY[purpose]
    if (!key || !categoryLists) return []

    return [
      {
        key,
        purpose,
        list: categoryLists[key],
        renderKey: `${key}-${index}`,
      },
    ]
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (typeof naver !== 'undefined') {
      setIsMapLoadReady(true)
      return
    }

    const timer = window.setInterval(() => {
      if (typeof naver !== 'undefined') {
        setIsMapLoadReady(true)
        window.clearInterval(timer)
      }
    }, 300)

    return () => {
      window.clearInterval(timer)
    }
  }, [isMapLoadReady])

  const errorAlert = isError && (
    <p role="alert" className="p-4 text-center text-sm text-gray-700">
      {isPlaceSearchServerError(error)
        ? '서버 문제로 장소를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
        : '장소를 불러오지 못했습니다.'}
    </p>
  )

  if (!categoryLists) return errorAlert || <LoadingScreen />

  return (
    <div className="max-w-md mx-auto p-4 space-y-4 pb-24">
      {errorAlert}
      {routeArr.map((place, index) => (
        <React.Fragment key={place.renderKey}>
          {place.list.length === 0 ? (
            <RoutePlaceCard>
              <div className="p-4">
                <h3 className="font-bold text-gray-900">{place.purpose}</h3>
                <p className="mt-1 text-sm text-gray-600">
                  근처에 장소가 없습니다
                </p>
              </div>
            </RoutePlaceCard>
          ) : (
            <section className="w-full flex overflow-x-auto scrollbar-hide">
              {groupRoutePlaces(place.list, place.key === 'busStop').map(
                ([key, group]) => {
                  const isGrouped = group.length > 1
                  return (
                    <div key={key} className="mb-2 w-full flex-shrink-0 pr-4">
                      <RoutePlaceCard selectable>
                        <div className="w-full">
                          {isGrouped && (
                            <>
                              <h3 className="px-4 pt-4 font-bold text-gray-900">
                                {group[0].item.name}
                              </h3>
                              <p className="px-4 pt-1 text-xs text-gray-600">
                                지도 데이터 제공 범위에 따라 운영 중인 일부
                                정류장이 검색 결과에 표시되지 않을 수 있어요.
                              </p>
                            </>
                          )}
                          {group.map(({ item, index: idx }, memberIndex) => {
                            const selectionKey = `${place.renderKey}-${item.id}-${idx}`
                            return (
                              <RoutePlaceList
                                key={selectionKey}
                                index={idx}
                                place={{ key: place.key, list: item }}
                                groupedStopNumber={
                                  isGrouped ? memberIndex + 1 : undefined
                                }
                                busStopSelected={
                                  selectedBusStop === selectionKey
                                }
                                onBusStopSelect={() => {
                                  onBusStopArrivalsReady(null)
                                  setSelectedBusStop(selectionKey)
                                }}
                                onBusStopArrivalsReady={onBusStopArrivalsReady}
                              />
                            )
                          })}
                        </div>
                      </RoutePlaceCard>
                    </div>
                  )
                },
              )}
            </section>
          )}
          {place.list.length > 0 && !!routeArr[index + 1]?.list.length && (
            <RoutePlaceArrow />
          )}
        </React.Fragment>
      ))}
    </div>
  )
}
