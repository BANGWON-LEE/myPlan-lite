import { Accuracy, Clipboard, Device, Share, type Location } from '@apps-in-toss/web-framework'
import type { ContextType } from 'react'
import type { RoutePlatformContext } from '@/features/platform/RoutePlatform'
import { buildMiniAppRoute } from '../routeLink'

function toPosition(location: Location): GeolocationPosition {
  const coords = {
    ...location.coords,
    speed: null,
    toJSON: () => location.coords,
  }
  return {
    coords,
    timestamp: location.timestamp,
    toJSON: () => ({ coords, timestamp: location.timestamp }),
  }
}

const appName = import.meta.env.VITE_TOSS_APP_NAME || 'my-plan'

export const tossPlatform: NonNullable<ContextType<typeof RoutePlatformContext>> = {
  async getPosition() {
    if (await Device.getLocation.getPermission() !== 'allowed' &&
      await Device.getLocation.openPermissionDialog() !== 'allowed') {
      throw Object.assign(new Error('위치 권한을 허용해 주세요.'), { code: 1 })
    }
    const location = await Device.getLocation({ accuracy: Accuracy.High })
    return { position: toPosition(location) }
  },
  watchPosition(onPosition, onError) {
    return Device.subscribeLocation({
      onEvent: location => onPosition(toPosition(location)),
      onError: error => onError(error instanceof Error ? error : { message: '' }),
      options: { accuracy: Accuracy.High, timeInterval: 1000, distanceInterval: 1 },
    })
  },
  async createShareLink(points, geometry) {
    const path = await buildMiniAppRoute(appName, points, geometry)
    return path ? Share.createLink({ path }) : null
  },
  async shareLink(url) {
    await Share.sendMessage({ message: `도보 경로를 공유했어요.\n${url}` })
  },
  async copyLink(url) {
    if (await Clipboard.setText.getPermission() !== 'allowed' &&
      await Clipboard.setText.openPermissionDialog() !== 'allowed') {
      throw new Error('클립보드 권한을 허용해 주세요.')
    }
    await Clipboard.setText(url)
  },
}
