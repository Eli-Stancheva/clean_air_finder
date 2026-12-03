import { Module } from '@nestjs/common'
import { DatabaseModule } from './common/database/database.module'
import { SensorCommunityModule } from './clients/sensor-community/SensorCommunityModule'
import { AirQualityModule } from './services/air-quality/AirQualityModule'
import { AirQualityImportModule } from './services/air-quality-import/AirQualityImportModule'
import { HealthModule } from './services/health/HealthModule'

@Module({
  imports: [
    AirQualityModule,
    DatabaseModule,
    SensorCommunityModule,
    AirQualityImportModule,
    HealthModule
  ],
})
export class AppModule { }
