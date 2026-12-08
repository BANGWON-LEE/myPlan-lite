import { expect, it, vi } from 'vitest'
import { shareRouteWithKakao } from './kakaoRouteShare'

it('puts the full route URL in the Kakao button rather than the message text', () => {
  const url = 'https://example.com/share?binaryRoute=route-data'
  const sendDefault = vi.fn()

  shareRouteWithKakao({ sendDefault }, url)

  expect(sendDefault).toHaveBeenCalledWith({
    objectType: 'text',
    text: '같이 갈 도보 루트를 공유했어요.',
    link: { mobileWebUrl: url, webUrl: url },
    buttonTitle: '루트 보기',
  })
})
