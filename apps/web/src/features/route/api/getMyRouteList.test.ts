import { filterApiData, formatResult } from '@/util/common/common'
import axios, { AxiosError, AxiosHeaders } from 'axios'
import { expect, it, vi } from 'vitest'
import { getMyRouteList, isPlaceSearchServerError } from './getMyRouteList'

vi.mock('axios', { spy: true })

it('keeps convenience stores separate while combining both parking keyword results', async () => {
  const convenienceStore = {
    id: 'store',
    name: '역 앞 편의점',
    middleBizName: '편의점',
    radius: '0.2',
  }
  const publicParking = {
    id: 'public',
    name: '중앙 공영주차장',
    middleBizName: '자동차시설',
    radius: '0.3',
  }
  const nearbyParking = {
    id: 'nearby',
    name: '역 앞 주차장',
    middleBizName: '자동차시설',
    radius: '0.1',
  }
  const unrelatedPlace = {
    id: 'unrelated',
    name: '역 앞 상가',
    middleBizName: '상가',
    radius: '0.05',
  }
  vi.mocked(axios.get)
    .mockResolvedValueOnce({
      data: { searchPoiInfo: { pois: { poi: [convenienceStore] } } },
    })
    .mockResolvedValueOnce({
      data: { searchPoiInfo: { pois: { poi: [unrelatedPlace, publicParking] } } },
    })
    .mockResolvedValueOnce({
      data: {
        searchPoiInfo: {
          pois: { poi: [unrelatedPlace, nearbyParking, publicParking] },
        },
      },
    })

  const selectedPurposes = ['편의점', '공영주차장']
  const keywordGroups = [['편의점'], ['공영주차장', '주차장']]
  const placeGroups = await getMyRouteList(null, keywordGroups, '1')
  expect(placeGroups).toEqual([[convenienceStore], [nearbyParking, publicParking]])
  const lists = formatResult(
    selectedPurposes,
    filterApiData(placeGroups, selectedPurposes),
  )

  expect(vi.mocked(axios.get).mock.calls.map(([, config]) => config?.params.purpose))
    .toEqual(['편의점', '공영주차장', '주차장'])
  expect(lists).toEqual({
    편의점: [convenienceStore],
    공영주차장: [nearbyParking, publicParking],
  })
})

it.each([400, 499, 500, 503, 599])('classifies HTTP %i from place lookup', async status => {
  const config = { headers: new AxiosHeaders() }
  const failure = new AxiosError('Place search failed', undefined, config, undefined, {
    status, statusText: '', data: null, headers: {}, config,
  })
  vi.mocked(axios.get).mockRejectedValueOnce(failure)

  const request = getMyRouteList(null, [['편의점']], '1')
  await expect(request).rejects.toBe(failure)
  expect(isPlaceSearchServerError(failure)).toBe(status >= 500)
})

it('does not classify a network error without an HTTP response as a server error', () => {
  expect(isPlaceSearchServerError(new AxiosError('Network error'))).toBe(false)
})
