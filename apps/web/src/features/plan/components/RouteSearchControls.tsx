import type { PlaceSearchResult } from '@/types/placeType'
import Link from 'next/link'
import { TimeCard } from '@/features/ui/TimeCard/TimeCard'
import type { useTimeCardBtn } from '@/features/ui/TimeCard/TimeCard.logic'
import { PrimaryButtonText } from '@/share/components/Button'
import { SectionTitle } from '@/share/components/Text'

export default function RouteSearchControls({
  time,
  purposes,
  startPlace,
}: {
  time: ReturnType<typeof useTimeCardBtn>
  purposes: string[]
  startPlace?: Pick<PlaceSearchResult, 'latitude' | 'longitude'>
}) {
  const { timeOptionsArr, selectedTime, onClick } = time
  const canSearch = purposes.length > 0

  return (
    <>
      <div className="mb-8">
        <SectionTitle className="mb-4">
          몇 분 거리까지의 장소를 원하시나요?
        </SectionTitle>
        <div className="flex gap-3">
          {timeOptionsArr.map(option => (
            <TimeCard
              key={option.time}
              time={option.time}
              isActive={selectedTime === option.radius}
              onClick={() => onClick(option.radius)}
            />
          ))}
        </div>
      </div>
      {canSearch ? (
        <Link
          href={{
            pathname: '/route',
            query: {
              purposes,
              time: selectedTime,
              ...(startPlace && {
                startLat: startPlace.latitude,
                startLng: startPlace.longitude,
              }),
            },
          }}
        >
          <PrimaryButtonText>장소 찾기</PrimaryButtonText>
        </Link>
      ) : (
        <PrimaryButtonText disabled>장소 찾기</PrimaryButtonText>
      )}
    </>
  )
}
