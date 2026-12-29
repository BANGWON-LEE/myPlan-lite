import { renderToStaticMarkup } from 'react-dom/server'
import { ArrowUp } from 'lucide-react'
import { RouteMarkerProps } from '@/types/marker'

// 경로 순번을 표시하고, 방위각이 있으면 해당 방향으로 회전한 화살표를 함께 표시한다.
export function RouteMarker({ index, color, busStopBearing, isBusStopDirectionLoading }: RouteMarkerProps) {
  const orderedMarkerStyle = `relative flex items-center justify-center w-8 h-8 rounded-full ${color} text-white text-sm font-bold border-2 border-white shadow-md`

  return (
    <div className={orderedMarkerStyle}>
      {index ?? ''}
      {(busStopBearing !== undefined || isBusStopDirectionLoading) && (
        <span
          className="absolute -right-3 -top-3 grid size-6 place-items-center rounded-full border border-indigo-200 bg-white text-indigo-700 shadow-sm"
          title={busStopBearing === undefined ? '정류장 방향 확인 중' : '다음 정류장 방향'}
        >
          {busStopBearing !== undefined ? (
            <ArrowUp aria-hidden="true" className="size-4" style={{ transform: `rotate(${busStopBearing}deg)` }} />
          ) : (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-700 motion-reduce:animate-none" />
          )}
        </span>
      )}
    </div>
  )
}

// 네이버 지도 마커의 HTML 아이콘으로 넘길 수 있도록 마커를 문자열로 변환한다.
export function renderRouteMarker(props: RouteMarkerProps) {
  return renderToStaticMarkup(<RouteMarker {...props} />)
}

export function MyMarker() {
  const currentWrapperStyle =
    'relative flex items-center justify-center w-6 h-6'

  const currrentDotStyle = `absolute w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow-md`

  const currentHaloStyle =
    'absolute w-6 h-6 rounded-full bg-blue-200 opacity-50 animate-ping'

  return (
    <div className={currentWrapperStyle}>
      <span className={currentHaloStyle} />
      <span className={currrentDotStyle} />
    </div>
  )
}

export function renderMyMarker() {
  return renderToStaticMarkup(<MyMarker />)
}
