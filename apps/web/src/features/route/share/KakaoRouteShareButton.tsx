'use client'

import { MessageCircle } from 'lucide-react'
import Script from 'next/script'
import { useState } from 'react'
import { shareRouteWithKakao } from './kakaoRouteShare'

const KAKAO_JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY?.trim()

export default function KakaoRouteShareButton({
  url,
  onFeedback,
}: {
  url: string
  onFeedback: (message: string) => void
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    KAKAO_JS_KEY ? 'loading' : 'unavailable',
  )

  function initializeSdk() {
    const sdk = window.Kakao
    if (!sdk || !KAKAO_JS_KEY) {
      setStatus('unavailable')
      return
    }

    try {
      if (!sdk.isInitialized()) sdk.init(KAKAO_JS_KEY)
      setStatus(sdk.isInitialized() ? 'ready' : 'unavailable')
    } catch {
      setStatus('unavailable')
    }
  }

  function share() {
    const sdk = window.Kakao
    if (!url) return
    if (status !== 'ready' || !sdk) {
      onFeedback('카카오톡 공유를 사용할 수 없어요. 링크 복사를 이용해 주세요.')
      return
    }

    try {
      // 클릭 처리 중 바로 SDK를 호출해 공유 대상 선택 창을 연다.
      shareRouteWithKakao(sdk.Share, url)
      onFeedback('')
    } catch {
      onFeedback('카카오톡 공유를 열지 못했어요. 링크 복사를 이용해 주세요.')
    }
  }

  return (
    <>
      {KAKAO_JS_KEY && (
        <Script
          src="https://t1.kakaocdn.net/kakao_js_sdk/2.8.1/kakao.min.js"
          integrity="sha384-OL+ylM/iuPLtW5U3XcvLSGhE8JzReKDank5InqlHGWPhb4140/yrBw0bg0y7+C9J"
          crossOrigin="anonymous"
          onReady={initializeSdk}
          onError={() => setStatus('unavailable')}
        />
      )}
      <button
        type="button"
        disabled={!url || status === 'loading'}
        onClick={share}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#FEE500] px-4 py-2.5 text-sm font-semibold text-neutral-900 disabled:opacity-50"
      >
        <MessageCircle size={16} aria-hidden="true" />
        카카오톡 공유
      </button>
    </>
  )
}
