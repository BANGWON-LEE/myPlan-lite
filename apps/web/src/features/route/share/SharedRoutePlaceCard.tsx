'use client'

import axios from 'axios'
import { useState } from 'react'
import { purposes } from '@/data/constant'
import { StatLabel } from '@/share/components/Text'
import { RoutePlaceCard, RoutePlaceCardHeading } from '../components/RoutePlaceCard'
import RoutePlaceCardDetails from '../components/RoutePlaceCardDetails'
import type { SharedPlaceDetails } from './sharedPlace'
import type { SharedRouteStop } from './sharedRoute'

export default function SharedRoutePlaceCard({
  point,
  index,
  distanceMeters,
}: {
  point: SharedRouteStop
  index: number
  distanceMeters?: number
}) {
  const [details, setDetails] = useState<SharedPlaceDetails>()
  const [status, setStatus] = useState<'idle' | 'loading' | 'missing' | 'error'>('idle')
  const category = purposes.find(purpose => purpose.key === point.category)

  async function loadDetails() {
    if (!point.name || status === 'loading') return

    setStatus('loading')
    const params = {
      name: point.name,
      latitude: String(point.y),
      longitude: String(point.x),
    }

    try {
      const response = await axios.get<SharedPlaceDetails>(
        `${process.env.NEXT_PUBLIC_ROUTE_API_ORIGIN ?? ''}/api/shared-place`,
        { params, validateStatus: status => (status >= 200 && status < 300) || status === 404 },
      )
      if (response.status === 404) {
        setStatus('missing')
        return
      }
      setDetails(response.data)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  return (
    <RoutePlaceCard>
      <div className="w-full p-4">
        <div className="mb-2">
          <RoutePlaceCardHeading index={index}>
            {details?.name || point.name || category?.label || '장소'}
          </RoutePlaceCardHeading>
          {(details?.category || category?.label) && (
            <StatLabel>{details?.category || category?.label}</StatLabel>
          )}
        </div>
        <RoutePlaceCardDetails
          phone={details?.phone}
          address={details?.address}
          distanceMeters={distanceMeters}
        />
        {point.name && !details && status !== 'missing' && (
          <button
            type="button"
            onClick={loadDetails}
            disabled={status === 'loading'}
            className="mt-3 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-indigo-700 disabled:opacity-50"
          >
            {status === 'loading' ? '조회 중…' : status === 'error' ? '다시 조회' : '장소 정보 보기'}
          </button>
        )}
        {(status === 'missing' || status === 'error') && (
          <p role="status" className="mt-2 text-sm text-gray-600">
            {status === 'missing' ? '일치하는 장소를 찾지 못했어요.' : '장소 정보를 불러오지 못했어요.'}
          </p>
        )}
      </div>
    </RoutePlaceCard>
  )
}
