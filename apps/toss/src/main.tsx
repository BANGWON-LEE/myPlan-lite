import { getSchemeUri, GetCurrentLocationPermissionError, Share } from '@apps-in-toss/web-framework'
import { purposes } from '@/data/constant'
import type { SharedRouteGeometry, SharedRouteStop } from '@/features/route/share/sharedRoute'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { findStops, findWalkingPath, getStartPoint, LocationPermissionDenied } from './routeApi'
import { buildMiniAppRoute, readMiniAppRoute } from './routeLink'
import WalkingMap from './WalkingMap'
import './styles.css'

const appName = import.meta.env.VITE_TOSS_APP_NAME || 'my-plan'
const distances = [
  { minutes: 10, radius: '1' },
  { minutes: 20, radius: '5' },
  { minutes: 30, radius: '10' },
]
type Route = { points: SharedRouteStop[]; geometry: SharedRouteGeometry }

function RouteView({ route }: { route: Route }) {
  return <>
    <WalkingMap {...route} />
    <ol className="stops">
      {route.points.map((point, index) => (
        <li key={index}>{point.name || purposes.find(category => category.key === point.category)?.label || '방문 장소'}</li>
      ))}
    </ol>
  </>
}

function SharedRoute({ url }: { url: URL }) {
  const [route, setRoute] = useState<Route | null>()
  useEffect(() => {
    void readMiniAppRoute(url.searchParams).then(({ points, geometry }) => {
      setRoute(points.length && geometry ? { points, geometry } : null)
    })
  }, [url])

  return <main>
    <h1>공유받은 도보 경로</h1>
    {route ? <RouteView route={route} /> : (
      <p role="status">{route === null ? '공유 경로를 열 수 없어요.' : '경로를 불러오는 중이에요.'}</p>
    )}
  </main>
}

function RoutePlanner() {
  const [selected, setSelected] = useState<string[]>([])
  const [radius, setRadius] = useState('1')
  const [route, setRoute] = useState<Route | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function search() {
    setBusy(true)
    setMessage('')
    setRoute(null)
    try {
      const start = await getStartPoint()
      const categories = selected.map(key => purposes.find(category => category.key === key)!)
      const groups = await findStops(start, categories, radius)
      const points = groups.flatMap(group => group.slice(0, 1))
      if (!points.length) {
        setMessage('주변에서 장소를 찾지 못했어요. 검색 범위를 바꿔 보세요.')
        return
      }
      const geometry = await findWalkingPath(start, points)
      setRoute({ points, geometry })
      if (groups.some(group => group.length === 0)) {
        setMessage('주변에서 찾은 장소만 경로에 담았어요.')
      }
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
      setMessage(code === 1 || error instanceof LocationPermissionDenied || error instanceof GetCurrentLocationPermissionError
        ? '위치 권한을 허용한 뒤 다시 찾아 주세요.'
        : '현재 위치나 경로를 불러오지 못했어요. 위치 설정과 연결 상태를 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function share() {
    if (!route) return
    setBusy(true)
    setMessage('')
    try {
      const path = await buildMiniAppRoute(appName, route.points, route.geometry)
      if (!path) {
        setMessage('경로가 너무 길어요. 방문 장소를 줄인 뒤 다시 공유해 주세요.')
        return
      }
      const link = await Share.createLink({ path })
      await Share.sendMessage({ message: `도보 경로를 공유했어요.\n${link}` })
    } catch {
      setMessage('공유 창을 열지 못했어요. 토스 앱에서 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return <main>
    <h1>가까운 장소 찾기</h1>
    <fieldset disabled={busy}>
      <legend>어디에 가고 싶어요?</legend>
      <div className="choices">
        {purposes.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" aria-pressed={selected.includes(key)}
            onClick={() => setSelected(previous => previous.includes(key)
              ? previous.filter(value => value !== key)
              : [...previous, key])}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>얼마나 걸을까요?</legend>
      <div className="distances">
        {distances.map(option => (
          <button key={option.radius} type="button" aria-pressed={option.radius === radius}
            onClick={() => setRadius(option.radius)}>{option.minutes}분</button>
        ))}
      </div>
    </fieldset>
    <button className="primary" type="button" onClick={search} disabled={busy || !selected.length}>
      현재 위치로 찾기
    </button>
    {busy && <p role="status">처리 중이에요.</p>}
    {message && <p role="status">{message}</p>}
    {route && <section aria-label="검색한 경로">
      <h2>추천 도보 경로</h2>
      <RouteView route={route} />
      <p>공유 링크에는 출발 위치와 방문 장소가 포함돼요.</p>
      <button className="primary" type="button" disabled={busy} onClick={share}>경로 공유</button>
    </section>}
  </main>
}

let url = new URL(window.location.href)
try {
  const scheme = getSchemeUri()
  if (scheme) url = new URL(scheme)
} catch {
  // 일반 브라우저에서 실행하면 주소 표시줄의 URL을 사용한다.
}
createRoot(document.getElementById('root')!).render(
  url.pathname === '/share' ? <SharedRoute url={url} /> : <RoutePlanner />,
)
