type KakaoRouteMessage = {
  objectType: 'text'
  text: string
  link: { mobileWebUrl: string; webUrl: string }
  buttonTitle: string
}

type KakaoShare = {
  sendDefault: (message: KakaoRouteMessage) => void
}

declare global {
  interface Window {
    Kakao?: {
      init: (key: string) => void
      isInitialized: () => boolean
      Share: KakaoShare
    }
  }
}

export function shareRouteWithKakao(share: KakaoShare, url: string) {
  // 긴 공유 URL은 채팅 본문 대신 버튼의 이동 주소에 넣는다.
  share.sendDefault({
    objectType: 'text',
    text: '같이 갈 도보 루트를 공유했어요.',
    link: { mobileWebUrl: url, webUrl: url },
    buttonTitle: '루트 보기',
  })
}
