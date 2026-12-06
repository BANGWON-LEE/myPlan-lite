import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { RequestMethod, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'

async function bootstrap(): Promise<void> {
  // The development server reads changes to .env when the API process restarts.
  if (existsSync('.env')) loadEnvFile()

  const app = await NestFactory.create(AppModule)

  app.setGlobalPrefix('api', {
    exclude: [
      { path: 'health/live', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  })
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  })
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  )
  app.enableShutdownHooks()

  await app.listen(Number(process.env.PORT ?? 4000))
}

void bootstrap()
