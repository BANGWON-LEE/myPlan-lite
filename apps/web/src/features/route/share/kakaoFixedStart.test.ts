import { expect, it, vi } from 'vitest'
import { buildShareableRouteUrl } from './buildShareableRouteUrl'
import { shareRouteWithKakao } from './kakaoRouteShare'
import { readSharedRoute } from './readSharedRoute'
import type { SharedRouteGeometry } from './sharedRoute'

it('opens the Kakao share link with the chosen departure coordinates and route', async () => {
  const origin = 'https://my-plan-nine.vercel.app'
  const points = [{ x: 126.9769, y: 37.5658, name: '약국', category: 'pharmacy' }]
  const geometry: SharedRouteGeometry = {
    start: { x: 126.978, y: 37.5665 },
    paths: [[[126.978, 37.5665], [126.9769, 37.5658]]],
  }
  const routeUrl = await buildShareableRouteUrl(origin, points, geometry)
  if (!routeUrl) throw new Error('Expected a shareable route URL')

  const sendDefault = vi.fn()
  shareRouteWithKakao({ sendDefault }, routeUrl)
  expect(sendDefault).toHaveBeenCalledOnce()
  const { mobileWebUrl, webUrl } = sendDefault.mock.calls[0][0].link
  expect(webUrl).toBe(mobileWebUrl)

  const url = new URL(mobileWebUrl)
  expect(url.pathname).toBe('/share')
  await expect(readSharedRoute(Object.fromEntries(url.searchParams)))
    .resolves.toEqual({ points, geometry })
})
