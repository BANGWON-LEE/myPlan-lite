import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildShareableRouteUrl } from './buildShareableRouteUrl'
import { buildCompressedSharedRouteUrl } from './compressedSharedRoute'
import { MAX_SHARED_URL_LENGTH, type SharedRouteGeometry } from './sharedRoute'

vi.mock('./compressedSharedRoute', () => ({ buildCompressedSharedRouteUrl: vi.fn() }))

const encode = vi.mocked(buildCompressedSharedRouteUrl)
const origin = 'https://example.com'
const points = [{ x: 127.0002, y: 37 }]
const geometry: SharedRouteGeometry = {
  start: { x: 127, y: 37 },
  paths: [
    [[127, 37], [127.00005, 37.0000225], [127.0001, 37]],
    [[127.0001, 37], [127.00015, 37.000040], [127.0002, 37]],
  ],
}
const tooLong = 'x'.repeat(MAX_SHARED_URL_LENGTH + 1)
const short = 'https://example.com/share?binaryRoute=ok'

beforeEach(() => encode.mockReset())

describe('adaptive shared route links', () => {
  it('keeps the 2.2m geometry when it already fits', async () => {
    encode.mockResolvedValue(short)
    await expect(buildShareableRouteUrl(origin, points, geometry)).resolves.toBe(short)
    expect(encode).toHaveBeenCalledExactlyOnceWith(origin, points, geometry)
  })

  it('tries 3.4m and 4.7m against the original paths when needed', async () => {
    encode.mockResolvedValueOnce(tooLong).mockRejectedValueOnce(new RangeError())
      .mockResolvedValueOnce(short)
    await expect(buildShareableRouteUrl(origin, points, geometry)).resolves.toBe(short)
    expect(encode.mock.calls.map(([, , route]) => route.paths.map(path => path.length)))
      .toEqual([[3, 3], [2, 3], [2, 2]])
  })

  it('returns no link when all three attempts are too long', async () => {
    encode.mockResolvedValue(tooLong)
    await expect(buildShareableRouteUrl(origin, points, geometry)).resolves.toBeNull()
    expect(encode).toHaveBeenCalledTimes(3)
  })
})
