import { MapPin } from 'lucide-react'
import type { PlaceSearchResult } from '@/types/placeType'

export default function StartPlaceResultList({
  places,
  selected,
  onSelect,
  onLocate,
}: {
  places: PlaceSearchResult[]
  selected: PlaceSearchResult | null
  onSelect: (place: PlaceSearchResult) => void
  onLocate: (place: PlaceSearchResult) => void
}) {
  if (places.length === 0) return null

  return (
    <ul
      aria-label="출발 장소 검색 결과"
      className="absolute inset-x-2 top-2 z-10 max-h-40 divide-y divide-gray-100 overflow-y-auto rounded-xl bg-white shadow-md"
    >
      {places.map((place, index) => (
        <li
          key={`${place.id}-${index}`}
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-gray-900"
        >
          <div className="min-w-0 flex-1 basis-28">
            <p className="text-sm font-semibold">{place.name}</p>
            {place.address && (
              <p className="text-xs text-gray-600">{place.address}</p>
            )}
          </div>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              aria-label={`${place.name} 위치찾기`}
              onClick={() => onLocate(place)}
              className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
            >
              <MapPin size={13} aria-hidden="true" /> 위치찾기
            </button>
            <button
              type="button"
              aria-label={`${place.name} 선택`}
              aria-pressed={selected === place}
              onClick={() => onSelect(place)}
              className="w-16 rounded-md bg-indigo-50 px-2 py-1.5 text-xs font-semibold text-indigo-700 aria-pressed:bg-indigo-700 aria-pressed:text-white"
            >
              {selected === place ? '선택됨' : '선택'}
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
