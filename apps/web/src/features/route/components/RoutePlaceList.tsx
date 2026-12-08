'use client'

import { RoutePlaceBtn } from '@/features/ui/RoutePlaceBtn/RoutePlaceBtn'
import { useRoutePlaceBtn } from '@/features/ui/RoutePlaceBtn/RoutePlaceBtn.logic'
import { StatLabel } from '@/share/components/Text'
import { placeType } from '@/types/placeType'
import RoutePlaceCardDetails from './RoutePlaceCardDetails'
import { RoutePlaceCardHeading } from './RoutePlaceCard'

export default function RoutePlaceList(props: {
  index: number
  place: { key: string; list: placeType | null }
  isDisabled: boolean
  routeArrSize: number
  routePlaceIdxList: number
}) {
  const { index, place, isDisabled, routeArrSize, routePlaceIdxList } = props

  const routePlaceBtn = useRoutePlaceBtn(index, place, isDisabled)

  const distanceMeters = Math.round(Number(place.list?.radius || 0) * 1000)

  return (
    <RoutePlaceBtn {...routePlaceBtn}>
      <div className="flex w-3/4">
        <div className="flex-1 p-4">
          <div className="flex w-full items-start justify-between mb-2">
            <div className="w-full grid text-left">
              <span className="text-sm font-semibold text-red-500">
                {routeArrSize <= routePlaceIdxList &&
                  '더 이상 추천할 장소가 없습니다'}
              </span>
              <RoutePlaceCardHeading index={index}>
                {place.list?.name}
              </RoutePlaceCardHeading>
              {/* StatLabel 컴포넌트 사용 */}
              <StatLabel>{place.list?.middleBizName}</StatLabel>
            </div>
          </div>
          <RoutePlaceCardDetails
            phone={place.list?.telNo}
            address={place.list?.newAddressList?.newAddress?.[0]?.fullAddressRoad}
            distanceMeters={distanceMeters}
          />
        </div>
      </div>
    </RoutePlaceBtn>
  )
}
