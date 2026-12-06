import { Module } from '@nestjs/common'
import { GoogleModule } from './google/google.module'
import { KakaoModule } from './kakao/kakao.module'
import { NaverModule } from './naver/naver.module'

@Module({
  imports: [GoogleModule, KakaoModule, NaverModule],
})
export class LoginModule {}
