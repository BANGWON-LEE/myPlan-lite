import { ForbiddenException } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'
import { SessionController } from './session.controller'
import { SessionService } from './session.service'

describe('SessionController', () => {
  it('blocks session requests from another origin before reading the exchange code', async () => {
    const exchange = vi.fn()
    const controller = new SessionController({ exchange } as unknown as SessionService)
    await expect(controller.exchange('https://other.example', 'myplan_exchange=code', {
      setHeader: vi.fn(),
    })).rejects.toBeInstanceOf(ForbiddenException)
    expect(exchange).not.toHaveBeenCalled()
  })
})
