import { createContext } from 'react'
import type { SmartLocationResult } from '@/util/location/location'
import type { SharedRouteGeometry, SharedRouteStop } from '@/features/route/share/sharedRoute'

type RoutePlatform = {
  getPosition: () => Promise<SmartLocationResult>
  watchPosition: (
    onPosition: PositionCallback,
    onError: (error: { message: string }) => void,
  ) => () => void
  createShareLink: (points: SharedRouteStop[], geometry: SharedRouteGeometry) => Promise<string | null>
  shareLink: (url: string) => Promise<void>
  copyLink: (url: string) => Promise<void>
}

export const RoutePlatformContext = createContext<RoutePlatform | null>(null)
