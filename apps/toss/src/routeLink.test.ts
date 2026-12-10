import { expect, it } from 'vitest'
import { buildMiniAppRoute, readMiniAppRoute } from './routeLink'

it('reopens the shared stops and walking geometry in the mini app', async () => {
  const points = [{ x: 127.01, y: 37.51, category: 'parking', name: '공영주차장' }]
  const geometry = { start: { x: 127, y: 37.5 }, paths: [[[127, 37.5], [127.01, 37.51]]] } as const
  const link = await buildMiniAppRoute('my-plan', points, {
    start: geometry.start,
    paths: [[[127, 37.5], [127.01, 37.51]]],
  })
  expect(link).toMatch(/^intoss:\/\/my-plan\/share\?/)
  await expect(readMiniAppRoute(new URL(link!).searchParams)).resolves.toEqual({ points, geometry })
})

it('rejects malformed route data', async () => {
  await expect(readMiniAppRoute(new URLSearchParams('binaryRoute=!invalid'))).resolves.toEqual({
    points: [],
    geometry: null,
  })
})
