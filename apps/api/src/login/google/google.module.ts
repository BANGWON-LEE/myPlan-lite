import { Module } from '@nestjs/common'
import { SessionModule } from '../session/session.module'
import { GoogleController } from './google.controller'
import { GoogleService } from './google.service'

@Module({
  imports: [SessionModule],
  controllers: [GoogleController],
  providers: [GoogleService],
})
export class GoogleModule {}
