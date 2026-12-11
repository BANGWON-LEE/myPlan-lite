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
import React, { useEffect, useMemo } from 'react'
import { usePlaceQuery } from '../api/api'
import RoutePlaceList from './RoutePlaceList'

export default function RoutePlace({
  position,
  queryPurposes,
  queryTime,
  setRouteList,
  routePlaceIndexes,
}: RoutePlaceProps) {
  const isMapLoadReady = useMapReadyStore(state => state.isMapReady)

  const setIsMapLoadReady = useMapReadyStore(state => state.setIsMapReady)

  const { data: placeList, isError, isPlaceholderData } = usePlaceQuery({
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

    return [{
      key,
      purpose,
      list: categoryLists[key],
      currentIdx: routePlaceIndexes[key] ?? 0,
      renderKey: `${key}-${index}`,
    }]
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

  if (!categoryLists) {
    return isError
      ? <p role="alert" className="p-4 text-center text-sm text-gray-700">장소를 불러오지 못했습니다.</p>
      : <LoadingScreen />
  }

  return (
    <div className="max-w-md mx-auto p-4 space-y-4 pb-24">
      {routeArr.map((place, index) => (
        <React.Fragment key={place.renderKey}>
          {place.list.length === 0 ? (
            <RoutePlaceCard>
              <div className="p-4">
                <h3 className="font-bold text-gray-900">{place.purpose}</h3>
                <p className="mt-1 text-sm text-gray-600">근처에 장소가 없습니다</p>
              </div>
            </RoutePlaceCard>
          ) : (
            <section className="w-full flex overflow-x-auto scrollbar-hide">
              {place.list.map((item, idx) => (
                <div
                  key={`${place.key}-${idx}`}
                  className="mb-2 w-full flex-shrink-0 pr-4 items-center justify-center"
                >
                  <RoutePlaceCard
                    selectable
                    unavailable={place.list.length <= place.currentIdx}
                  >
                    <RoutePlaceList
                      index={idx}
                      place={{ key: place.key, list: item }}
                      isDisabled={place.list.length <= place.currentIdx}
                      routeArrSize={place.list.length}
                      routePlaceIdxList={place.currentIdx}
                    />
                  </RoutePlaceCard>
                </div>
              ))}
            </section>
          )}
          {place.list.length > 0 && !!routeArr[index + 1]?.list.length && <RoutePlaceArrow />}
        </React.Fragment>
      ))}
    </div>
  )
}
