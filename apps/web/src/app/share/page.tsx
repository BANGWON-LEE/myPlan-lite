import type { Metadata } from 'next'
import { readSharedRoute } from '@/features/route/share/readSharedRoute'
import SharedRouteView from '@/features/route/share/SharedRouteView'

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

  return <SharedRouteView points={points} geometry={geometry} />
}
