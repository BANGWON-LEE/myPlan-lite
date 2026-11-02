import { Controller, Get } from '@nestjs/common'
import type { LiveHealthResponse } from '@my-plan/contracts'

@Controller('health')
export class HealthController {
  @Get('live')
  live(): LiveHealthResponse {
    return { status: 'ok', service: 'api' }
  }
}
