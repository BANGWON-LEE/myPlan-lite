'use client'

import { Share2 } from 'lucide-react'
import { useContext, useRef, useState } from 'react'
import { RoutePlatformContext } from '@/features/platform/RoutePlatform'
import RouteShareDialog from './RouteShareDialog'
import { buildShareableRouteUrl } from './buildShareableRouteUrl'
import type { SharedRouteGeometry, SharedRouteStop } from './sharedRoute'

export default function RouteShareButton({
  points,
  geometry,
}: {
  points: SharedRouteStop[]
  geometry?: SharedRouteGeometry
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const shareRequest = useRef(0)
  const [url, setUrl] = useState('')
  const [feedback, setFeedback] = useState('')
  const platform = useContext(RoutePlatformContext)

  async function openShare() {
    // 팝업을 다시 열었을 때 이전 압축 결과가 새 링크를 덮어쓰지 않도록 요청을 구분한다.
    const request = ++shareRequest.current
    setUrl('')
    setFeedback(
      geometry ? '공유 링크를 만드는 중이에요.' : '공유할 도보 경로가 준비되면 다시 열어 주세요.',
    )
    dialog.current?.showModal()
    if (!geometry) return

    try {
      const link = platform
        ? await platform.createShareLink(points, geometry)
        : await buildShareableRouteUrl(window.location.origin, points, geometry)
      if (request !== shareRequest.current) return
      if (!link) {
        setFeedback('경로가 너무 길어 링크로 공유할 수 없어요.')
        return
      }
      setUrl(link)
      setFeedback('')
    } catch {
      if (request !== shareRequest.current) return
      setFeedback('공유 링크를 만들지 못했어요. 다시 시도해 주세요.')
    }
  }

  async function copyLink() {
    try {
      // 복사에 실패해도 팝업에 주소가 남아 있어 직접 복사할 수 있다.
      if (platform) await platform.copyLink(url)
      else await navigator.clipboard.writeText(url)
      setFeedback('링크를 복사했어요.')
    } catch {
      setFeedback('자동으로 복사할 수 없어요. 아래 링크를 직접 복사해 주세요.')
    }
  }

  async function shareInToss() {
    if (!platform || !url) return
    try {
      await platform.shareLink(url)
      setFeedback('')
    } catch {
      setFeedback('공유 창을 열지 못했어요. 링크 복사를 이용해 주세요.')
    }
  }

  return (
    <div className="ml-auto">
      <button
        type="button"
        onClick={openShare}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        <Share2 size={16} aria-hidden="true" />
        공유하기
      </button>
      <RouteShareDialog
        dialogRef={dialog}
        url={url}
        feedback={feedback}
        onCopy={copyLink}
        onFeedback={setFeedback}
        onPlatformShare={platform ? shareInToss : undefined}
      />
    </div>
  )
}
