'use client'

import { Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { PlaceSearchResult } from '@/types/placeType'
import StartPlaceMap from './StartPlaceMap'
import StartPlaceResultList from './StartPlaceResultList'
import PurposeCard from '@/features/ui/PurposeCard/PurposeCard'
import { usePurposeCardbtn } from '@/features/ui/PurposeCard/PurposeCard.logic'
import type { useTimeCardBtn } from '@/features/ui/TimeCard/TimeCard.logic'
import RouteSearchControls from './RouteSearchControls'

export default function StartPlaceSearch({
  time,
}: {
  time: ReturnType<typeof useTimeCardBtn>
}) {
  const [keyword, setKeyword] = useState('')
  const [places, setPlaces] = useState<PlaceSearchResult[]>([])
  const [preview, setPreview] = useState<PlaceSearchResult>()
  const [selected, setSelected] = useState<PlaceSearchResult | null>(null)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const { selectedPurpose, purposes } = usePurposeCardbtn()

  useEffect(() => () => request.current?.abort(), [])

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const purpose = keyword.trim()
    if (!purpose) return setStatus('검색어를 입력해 주세요.')

    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setPlaces([])
    setSelected(null)
    setPreview(undefined)
    setLoading(true)
    setStatus('장소를 검색하는 중이에요.')

    try {
      const query = new URLSearchParams({ purpose })
      const apiOrigin = process.env.NEXT_PUBLIC_ROUTE_API_ORIGIN ?? ''
      const response = await fetch(`${apiOrigin}/api/searchPlace?${query}`, {
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('Place search failed')
      const { places } = (await response.json()) as {
        places: PlaceSearchResult[]
      }
      if (controller.signal.aborted) return
      setPlaces(places)
      setStatus(places.length ? '' : '검색 결과가 없어요.')
    } catch {
      if (!controller.signal.aborted)
        setStatus('장소를 검색하지 못했어요. 다시 시도해 주세요.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <div className="mb-4 rounded-2xl border border-indigo-100 bg-white p-4">
      <form onSubmit={search} role="search">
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
              request.current?.abort()
              setKeyword(event.target.value)
              setPlaces([])
              setSelected(null)
              setPreview(undefined)
              setLoading(false)
              setStatus('')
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
        <StartPlaceMap place={preview ?? places[0]} />
        <StartPlaceResultList
          places={places}
          selected={selected}
          onSelect={setSelected}
          onLocate={place => setPreview({ ...place })}
        />
      </div>
      {selected && (
        <p role="status" className="mt-3 text-sm font-medium text-indigo-700">
          선택한 출발 장소 · {selected.name}
        </p>
      )}
      {selected && (
        <div className="mb-8 grid grid-cols-2 gap-4">
          {purposes.map(({ key, ...purpose }) => (
            <PurposeCard key={key} {...purpose} />
          ))}
        </div>
      )}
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
