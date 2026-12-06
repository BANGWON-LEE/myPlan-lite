import { describe, expect, it } from 'vitest'
import { toggleLoginExpanded } from './inlineSocialLoginState'

describe('toggleLoginExpanded', () => {
  it('opens the provider choices from the initial state', () => {
    expect(toggleLoginExpanded(false)).toBe(true)
  })

  it('closes the provider choices when activated again', () => {
    const opened = toggleLoginExpanded(false)

    expect(toggleLoginExpanded(opened)).toBe(false)
  })
})
