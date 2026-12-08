import { Clock, MapPin, Phone } from 'lucide-react'
import { getHourTimeMinTimeFormat } from '@/util/common/common'

export default function RoutePlaceCardDetails({
  phone,
  address,
  distanceMeters,
}: {
  phone?: string
  address?: string
  distanceMeters?: number
}) {
  const time = distanceMeters === undefined
    ? undefined
    : getHourTimeMinTimeFormat(distanceMeters)

  return (
    <div className="grid items-center gap-3 text-sm text-gray-600">
      {phone && (
        <div className="flex items-center gap-1">
          <Phone className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
          <span>{phone}</span>
        </div>
      )}
      {address && (
        <div className="flex items-center gap-1">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{address}</span>
        </div>
      )}
      {distanceMeters !== undefined && time && (
        <>
          <div className="flex items-center gap-1">
            <MapPin className="h-4 w-4 text-indigo-500" aria-hidden="true" />
            <span>도보 거리 {distanceMeters.toLocaleString()}m</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{time.hours > 0 && `${time.hours}시간 `}{time.minutes}분</span>
          </div>
        </>
      )}
    </div>
  )
}
