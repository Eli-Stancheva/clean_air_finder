import { Module } from '@nestjs/common'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { DatabaseModule } from './common/database/database.module'
import { SensorCommunityModule } from './clients/sensor-community/SensorCommunityModule'
import { AirQualityModule } from './services/air-quality/air-quality.module'
import { AirQualityImportModule } from './services/air-quality-import/AirQualityImportModule'
import { HealthModule } from './services/health/health.module'

@Module({
  imports: [AirQualityModule, DatabaseModule, SensorCommunityModule, AirQualityImportModule, HealthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
