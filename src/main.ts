import { join } from 'path'
import { Logger } from '@nestjs/common'
import { AppModule } from './app.module'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AirQualityImportService } from './services/air-quality-import'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)

  app.useStaticAssets(join(__dirname, '..', 'public'))
  await app.listen(3000)

  const importService = app.get(AirQualityImportService)

  void importService.importHistoricalData().catch(error => {
    Logger.error('Startup import failed', error)
  })
}
bootstrap()
