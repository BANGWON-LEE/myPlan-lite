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
import React, { useEffect } from 'react'
import { usePlaceQuery } from '../api/api'
import RoutePlaceList from './RoutePlaceList'

export default function RoutePlace({
  position,
  queryPurposes,
  queryTime,
  routeList,
  setRouteList,
  routePlaceIndexes,
}: RoutePlaceProps) {
  const isMapLoadReady = useMapReadyStore(state => state.isMapReady)

  const setIsMapLoadReady = useMapReadyStore(state => state.setIsMapReady)

  const { data: placeList } = usePlaceQuery({
    position,
    queryPurposes,
    queryTime,
  })

  const routeArr: {
    key: RouteCategoryKey
    list: TmapPoiItem[]
    currentIdx: number
    routeArrSize: number
    renderKey: string
  }[] = []

  queryPurposes.forEach((purpose, index) => {
    const categoryKey = PURPOSE_TO_CATEGORY_KEY[purpose]
    if (!categoryKey) return

    const currentIdx = routePlaceIndexes[categoryKey] ?? 0
    const placeList = routeList[categoryKey] ?? []
    const selectedPlace = placeList

    if (!selectedPlace || selectedPlace.length === 0) return

    routeArr.push({
      key: categoryKey,
      list: selectedPlace,
      currentIdx,
      routeArrSize: placeList.length,
      renderKey: `${categoryKey}-${index}`,
    })
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!position) return
    if (placeList === undefined) return

    const filterApiArr = filterApiData(placeList, queryPurposes)
    const formatApiData = formatResult(queryPurposes, filterApiArr)

    const listArr: Record<RouteCategoryKey, TmapPoiItem[]> = {
      bank: [],
      hospital: [],
      pharmacy: [],
      shopping: [],
      parking: [],
      toilet: [],
    }

    addValueByCategory(listArr, formatApiData)
    setRouteList(listArr)
  }, [placeList, position, queryPurposes, setRouteList])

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

  return (
    <React.Fragment>
      {routeArr.length > 0 ? (
        <div className="max-w-md mx-auto p-4 space-y-4 pb-24">
          {routeArr.map((place, index) => (
            <React.Fragment key={place.renderKey}>
              <section className="w-full flex overflow-x-auto scrollbar-hide">
                {place.list.map((item: TmapPoiItem, idx: number) => (
                  <div
                    key={`${place.key}-${idx}`}
                    className="mb-2 w-full flex-shrink-0 pr-4  items-center justify-center"
                  >
                    <RoutePlaceCard
                      selectable
                      unavailable={place.routeArrSize <= place.currentIdx}
                    >
                      <RoutePlaceList
                        index={idx}
                        place={{ key: place.key, list: item }}
                        isDisabled={place.routeArrSize <= place.currentIdx}
                        routeArrSize={place.routeArrSize}
                        routePlaceIdxList={place.currentIdx}
                      />
                    </RoutePlaceCard>
                  </div>
                ))}
              </section>
              {index < routeArr.length - 1 && <RoutePlaceArrow />}
            </React.Fragment>
          ))}
        </div>
      ) : (
        <LoadingScreen />
      )}
    </React.Fragment>
  )
}
