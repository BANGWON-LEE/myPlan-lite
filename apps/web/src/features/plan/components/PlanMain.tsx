'use client'
import React, { useState } from 'react'

import { SectionTitle } from '@/share/components/Text'
import { usePurposeCardbtn } from '../../ui/PurposeCard/PurposeCard.logic'
import PurposeCard from '../../ui/PurposeCard/PurposeCard'
import { useTimeCardBtn } from '../../ui/TimeCard/TimeCard.logic'
import StartPlaceSearch from './StartPlaceSearch'
import RouteSearchControls from './RouteSearchControls'

export default function PlanMain() {
  const [useCurrentLocation, setUseCurrentLocation] = useState(false)
  const { selectedPurpose, purposes } = usePurposeCardbtn()

  const time = useTimeCardBtn()

  return (
    <React.Fragment>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>어떤 장소를 찾고 싶으세요?</SectionTitle>
        <button
          type="button"
          role="switch"
          aria-label="현재 위치를 출발지로 사용"
          aria-checked={useCurrentLocation}
          onClick={() => setUseCurrentLocation(current => !current)}
          className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-800"
        >
          {useCurrentLocation ? '장소 검색 기반' : '현재 위치 기반'}
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 ${useCurrentLocation ? 'justify-end bg-indigo-600' : 'justify-start bg-gray-400'}`}
          >
            <span className="h-4 w-4 rounded-full bg-white" />
          </span>
        </button>
      </div>
      {useCurrentLocation ? (
        <StartPlaceSearch time={time} />
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4">
            {purposes.map(({ key, ...purpose }) => (
              <PurposeCard key={key} {...purpose} />
            ))}
          </div>
          <RouteSearchControls time={time} purposes={selectedPurpose} />
        </>
      )}
    </React.Fragment>
  )
}
