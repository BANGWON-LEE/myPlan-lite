'use client'

import { Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { PlaceSearchResult } from '@/types/placeType'
import StartPlaceMap from './StartPlaceMap'
import StartPlaceResultList from './StartPlaceResultList'
import { usePurposeCardbtn } from '@/features/ui/PurposeCard/PurposeCard.logic'
import type { useTimeCardBtn } from '@/features/ui/TimeCard/TimeCard.logic'
import RouteSearchControls from './RouteSearchControls'
import PurposeGrid from './PurposeGrid'
import { fetchStartPlaces } from '../api/fetchStartPlaces'

export default function StartPlaceSearch({
  time,
}: {
  time: ReturnType<typeof useTimeCardBtn>
}) {
  const [keyword, setKeyword] = useState('')
  const [places, setPlaces] = useState<PlaceSearchResult[]>([])
  // 미리보기는 지도에 표시할 장소이고, 선택값은 경로 검색에 넘길 출발지다.
  const [preview, setPreview] = useState<PlaceSearchResult>()
  const [selected, setSelected] = useState<PlaceSearchResult | null>(null)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  // 렌더링 사이에 요청 컨트롤러를 보관해 이전 검색을 취소할 수 있게 한다.
  const request = useRef<AbortController | null>(null)
  const { selectedPurpose, ...purposeGrid } = usePurposeCardbtn()

  // 검색 화면을 떠날 때 진행 중인 요청을 취소한다.
  useEffect(() => () => request.current?.abort(), [])

  // API 응답을 반영할 때와 검색 화면 상태를 초기화할 때 같은 콜백을 사용한다.
  function onPlacesReceived(nextPlaces: PlaceSearchResult[]) {
    setPlaces(nextPlaces)
  }

  function onStatusChange(nextStatus: string) {
    setStatus(nextStatus)
  }

  function onLoadingChange(isLoading: boolean) {
    setLoading(isLoading)
  }

  function onPreviewChange(place?: PlaceSearchResult) {
    setPreview(place ? { ...place } : undefined)
  }

  function onSelectionChange(place: PlaceSearchResult | null) {
    setSelected(place)
  }

  async function onSearch(event: FormEvent<HTMLFormElement>) {
    // 검색 버튼과 Enter를 같은 폼 이벤트로 받고, 페이지 이동을 막는다.
    event.preventDefault()
    const purpose = keyword.trim()
    if (!purpose) return onStatusChange('검색어를 입력해 주세요.')

    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    // 새 결과가 오기 전에 이전 결과와 출발지 선택을 비운다.
    onPlacesReceived([])
    onSelectionChange(null)
    onPreviewChange()
    await fetchStartPlaces(purpose, controller.signal, {
      onPlacesReceived,
      onStatusChange,
      onLoadingChange,
    })
  }

  return (
    <div className="mb-4 rounded-2xl border border-indigo-100 bg-white p-4">
      <form onSubmit={onSearch} role="search">
        <label
          htmlFor="start-place"
          className="mb-2 block text-sm font-semibold text-gray-800"
        >
          출발 장소
        </label>
        <div className="flex gap-2">
          <input
            id="start-place"
            type="search"
            value={keyword}
            maxLength={100}
            onChange={event => {
              // 수정 전 검색어의 응답이 현재 화면에 반영되지 않도록 취소한다.
              request.current?.abort()
              setKeyword(event.target.value)
              onPlacesReceived([])
              onSelectionChange(null)
              onPreviewChange()
              onLoadingChange(false)
              onStatusChange('')
            }}
            placeholder="장소 이름 또는 주소"
            className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900"
          />
          <button
            type="submit"
            disabled={!keyword.trim() || loading}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Search size={16} aria-hidden="true" /> 검색
          </button>
        </div>
      </form>
      {status && (
        <p role="status" className="mt-3 text-sm text-gray-600">
          {status}
        </p>
      )}
      <div className="relative isolate mt-3">
        {/* 위치찾기를 누르기 전에는 첫 번째 검색 결과를 지도에 표시한다. */}
        <StartPlaceMap place={preview ?? places[0]} />
        <StartPlaceResultList
          places={places}
          selected={selected}
          onSelect={onSelectionChange}
          onLocate={onPreviewChange}
        />
      </div>
      {selected && (
        <p role="status" className="mt-3 text-sm font-medium text-indigo-700">
          선택한 출발 장소 · {selected.name}
        </p>
      )}
      {selected && <PurposeGrid {...purposeGrid} />}
      {selected && (
        <div className="mt-4">
          <RouteSearchControls
            time={time}
            purposes={selectedPurpose}
            startPlace={selected}
          />
        </div>
      )}
    </div>
  )
}
