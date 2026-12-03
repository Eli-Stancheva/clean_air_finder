import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AirQualityImportService } from './services/air-quality-import';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  await app.listen(3000)

  const importService = app.get(AirQualityImportService)

  void importService.importHistoricalData().catch(error => {
    Logger.error('Startup import failed', error)
  })
}
bootstrap();
