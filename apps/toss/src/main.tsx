import { getSchemeUri } from '@apps-in-toss/web-framework'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import PlanHome from '@/features/plan/components/PlanHome'
import RoutePage from '@/app/route/page'
import SharedRouteView from '@/features/route/share/SharedRouteView'
import { RoutePlatformContext } from '@/features/platform/RoutePlatform'
import '@/app/globals.css'
import './fonts.css'
import { readMiniAppRoute } from './routeLink'
import { useCurrentUrl } from './platform/navigation'
import { tossPlatform } from './platform/toss'

function SharedRoute({ query }: { query: string }) {
  const [route, setRoute] = useState<Awaited<ReturnType<typeof readMiniAppRoute>>>()
  useEffect(() => {
    let active = true
    void readMiniAppRoute(new URLSearchParams(query)).then(result => {
      if (active) setRoute(result)
    })
    return () => { active = false }
  }, [query])
  return <SharedRouteView points={route?.points ?? []} geometry={route?.geometry ?? null} loading={!route} />
}

function App() {
  const currentUrl = useCurrentUrl()
  const url = new URL(currentUrl, window.location.origin)
  const platform = import.meta.env.DEV && !import.meta.env.VITE_TOSS_NATIVE ? null : tossPlatform
  return <RoutePlatformContext.Provider value={platform}>
    {url.pathname === '/share' ? <SharedRoute key={url.search} query={url.search} />
      : url.pathname === '/route' ? <RoutePage />
        : <PlanHome />}
  </RoutePlatformContext.Provider>
}

try {
  const launchUri = getSchemeUri()
  if (launchUri) {
    const url = new URL(launchUri)
    if (url.pathname === '/share' || url.pathname === '/route') {
      window.history.replaceState(null, '', url.pathname + url.search)
    }
  }
} catch {
  // 브라우저에서는 현재 주소를 그대로 사용한다.
}

createRoot(document.getElementById('root')!).render(<App />)
