import axios from 'axios'
import type { PlaceSearchResult } from '@/types/placeType'

export async function fetchStartPlaces(
  purpose: string,
  signal: AbortSignal,
  {
    onPlacesReceived,
    onStatusChange,
    onLoadingChange,
  }: {
    onPlacesReceived: (places: PlaceSearchResult[]) => void
    onStatusChange: (status: string) => void
    onLoadingChange: (loading: boolean) => void
  },
) {
  onLoadingChange(true)
  onStatusChange('장소를 검색하는 중이에요.')

  try {
    const apiOrigin = process.env.NEXT_PUBLIC_ROUTE_API_ORIGIN ?? ''
    const { data } = await axios.get<{ places: PlaceSearchResult[] }>(
      `${apiOrigin}/api/searchPlace`,
      { params: { purpose }, signal },
    )
    if (signal.aborted) return
    onPlacesReceived(data.places)
    onStatusChange(data.places.length ? '' : '검색 결과가 없어요.')
  } catch {
    if (!signal.aborted) {
      onStatusChange('장소를 검색하지 못했어요. 다시 시도해 주세요.')
    }
  } finally {
    if (!signal.aborted) onLoadingChange(false)
  }
}
