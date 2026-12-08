import type { Metadata } from 'next'
import { readSharedRoute } from '@/features/route/share/readSharedRoute'
import SharedRouteMap from '@/features/route/share/SharedRouteMap'
import Link from 'next/link'
import { Fragment } from 'react'
import { RoutePlaceArrow } from '@/features/route/components/RoutePlaceCard'
import SharedRoutePlaceCard from '@/features/route/share/SharedRoutePlaceCard'
import { getDistanceMeters } from '@/util/location/calibration/geo'
import type { TmapCoordinate } from '@/types/routeType'

function getPathDistance(path: TmapCoordinate[] | undefined) {
  if (!path) return undefined

  // 장소를 조회할 때 쓴 검색 반경 대신 공유된 도보 경로선의 길이를 합산한다.
  let distance = 0
  for (let index = 1; index < path.length; index++) {
    const [previousLongitude, previousLatitude] = path[index - 1]
    const [longitude, latitude] = path[index]
    distance += getDistanceMeters(
      { longitude: previousLongitude, latitude: previousLatitude },
      { longitude, latitude },
    )
  }
  return Math.round(distance)
}

export const metadata: Metadata = {
  title: '공유된 루트 | 마이 플랜',
  robots: { index: false },
  referrer: 'no-referrer',
}

export default async function SharedRoutePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { points, geometry } = await readSharedRoute(await searchParams)

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-xl font-semibold">공유된 루트</h1>
      {points.length > 0 ? (
        <>
          <SharedRouteMap points={points} geometry={geometry} />
          {geometry && <p className="text-sm text-gray-600">● 출발 위치</p>}
          <div className="space-y-4">
            {points.map((point, index) => (
              <Fragment key={`${index}:${point.x}:${point.y}:${point.name ?? ''}`}>
                <SharedRoutePlaceCard
                  point={point}
                  index={index}
                  distanceMeters={getPathDistance(geometry?.paths[index])}
                />
                {index < points.length - 1 && <RoutePlaceArrow />}
              </Fragment>
            ))}
          </div>
        </>
      ) : (
        <p>공유 링크를 확인해 주세요.</p>
      )}
      <Link href="/" className="inline-block text-sm font-medium text-indigo-700">
        새 루트 추천받기
      </Link>
    </main>
  )
}
