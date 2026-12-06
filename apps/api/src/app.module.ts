import { Module } from '@nestjs/common'
import { DatabaseModule } from './database/database.module'
import { HealthModule } from './health/health.module'
import { LoginModule } from './login/login.module'

@Module({
  imports: [DatabaseModule, HealthModule, LoginModule],
})
export class AppModule {}
