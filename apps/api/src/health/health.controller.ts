import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import type { LiveHealthResponse, ReadyHealthResponse } from '@my-plan/contracts'
import { HealthService } from './health.service'

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  live(): LiveHealthResponse {
    return { status: 'ok', service: 'api' }
  }

  @Get('ready')
  async ready(): Promise<ReadyHealthResponse> {
    const response = await this.healthService.ready()

    if (response.status === 'unavailable') {
      throw new ServiceUnavailableException(response)
    }

    return response
  }
}
