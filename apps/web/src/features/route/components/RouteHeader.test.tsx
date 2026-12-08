import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import RouteHeader from './RouteHeader'

vi.mock('@/share/components/Text', () => ({
  SectionTitle: ({ children }: { children: React.ReactNode }) => children,
}))

describe('RouteHeader', () => {
  it('hides sharing while no route is available', () => {
    expect(renderToStaticMarkup(<RouteHeader />)).not.toContain('공유하기')
  })

  it('shows the share button when a route is available', () => {
    const markup = renderToStaticMarkup(<RouteHeader sharePoints={[{ x: 127, y: 37, category: 'pharmacy' }]} />)
    expect(markup).toMatch(/<button[^>]*>.*공유하기.*<\/button>/)
  })
})
