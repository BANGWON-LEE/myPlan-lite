import { useEffect, useRef, type ComponentProps } from 'react'

const scripts = new Map<string, Promise<Event>>()

type ScriptProps = Omit<ComponentProps<'script'>, 'onLoad' | 'onError'> & {
  src: string
  strategy?: string
  onLoad?: (event: Event) => void
  onReady?: () => void
  onError?: () => void
}

export default function Script({ src, type, integrity, crossOrigin, onLoad, onReady, onError }: ScriptProps) {
  const callbacks = useRef({ onLoad, onReady, onError })
  useEffect(() => {
    callbacks.current = { onLoad, onReady, onError }
  }, [onLoad, onReady, onError])
  useEffect(() => {
    let active = true
    let pending = scripts.get(src)
    if (!pending) {
      pending = new Promise<Event>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = src
        if (type) script.type = type
        if (integrity) script.integrity = integrity
        if (crossOrigin) script.crossOrigin = crossOrigin
        script.onload = resolve
        script.onerror = () => {
          script.remove()
          scripts.delete(src)
          reject(new Error('스크립트를 불러오지 못했어요.'))
        }
        document.head.appendChild(script)
      })
      scripts.set(src, pending)
    }
    pending.then(event => {
      if (!active) return
      callbacks.current.onLoad?.(event)
      callbacks.current.onReady?.()
    }).catch(() => {
      if (active) callbacks.current.onError?.()
    })
    return () => { active = false }
  }, [src, type, integrity, crossOrigin])
  return null
}
