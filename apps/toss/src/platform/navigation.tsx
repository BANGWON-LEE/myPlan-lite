import { useMemo, useSyncExternalStore, type ComponentProps } from 'react'

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}

export function useCurrentUrl() {
  return useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search)
}

export function useSearchParams() {
  const url = useCurrentUrl()
  return useMemo(() => new URL(url, window.location.origin).searchParams, [url])
}

function navigate(href: string, replace = false) {
  if (replace) window.history.replaceState(null, '', href)
  else window.history.pushState(null, '', href)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

const router = { replace: (href: string) => navigate(href, true) }
export function useRouter() {
  return router
}

type LinkHref = string | { pathname: string; query?: Record<string, string | number | string[]> }
export default function Link({ href, onClick, ...props }: Omit<ComponentProps<'a'>, 'href'> & { href: LinkHref }) {
  let target = href
  if (typeof target !== 'string') {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(target.query ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item))
    }
    target = query.size ? `${target.pathname}?${query}` : target.pathname
  }
  const path = target
  return <a {...props} href={path} onClick={event => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey || !path.startsWith('/') || path.startsWith('//')) return
    event.preventDefault()
    navigate(path)
  }} />
}
