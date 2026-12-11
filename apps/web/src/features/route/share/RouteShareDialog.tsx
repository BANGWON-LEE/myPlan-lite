import { Copy, Share2 } from 'lucide-react'
import type { Ref } from 'react'
import KakaoRouteShareButton from './KakaoRouteShareButton'

export default function RouteShareDialog({
  dialogRef,
  url,
  feedback,
  onCopy,
  onFeedback,
  onPlatformShare,
}: {
  dialogRef: Ref<HTMLDialogElement>
  url: string
  feedback: string
  onCopy: () => void
  onFeedback: (message: string) => void
  onPlatformShare?: () => void
}) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="route-share-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5 shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="route-share-title" className="font-semibold">루트 공유</h2>
        <form method="dialog">
          <button className="rounded-lg px-2 py-1 text-sm text-gray-600">닫기</button>
        </form>
      </div>
      <p className="mt-2 text-sm text-gray-600">
        링크를 받은 사람은 출발 위치와 도보 경로를 볼 수 있어요.
      </p>
      <button
        type="button"
        disabled={!url}
        onClick={onCopy}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        <Copy size={16} aria-hidden="true" />
        링크 복사
      </button>
      {onPlatformShare ? (
        <button type="button" disabled={!url} onClick={onPlatformShare}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50">
          <Share2 size={16} aria-hidden="true" />
          경로 공유
        </button>
      ) : <KakaoRouteShareButton url={url} onFeedback={onFeedback} />}
      <p role="status" className="mt-2 text-sm text-gray-700">{feedback}</p>
      {/* 링크를 직접 복사할 수 있도록 입력란에 포커스가 오면 주소 전체를 선택한다. */}
      {url && (
        <input
          aria-label="공유 링크"
          readOnly
          value={url}
          onFocus={event => event.currentTarget.select()}
          className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
      )}
    </dialog>
  )
}
