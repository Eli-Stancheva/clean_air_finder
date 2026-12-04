import { Module } from '@nestjs/common'
import { HealthModule } from './services/health/HealthModule'
import { DatabaseModule } from './common/database/DatabaseModule'
import { AirQualityModule } from './services/air-quality/AirQualityModule'
import { SensorCommunityModule } from './clients/sensor-community/SensorCommunityModule'
import { AirQualityImportModule } from './services/air-quality-import/AirQualityImportModule'

@Module({
  imports: [
    HealthModule,
    DatabaseModule,
    AirQualityModule,
    AirQualityImportModule,
  ],
})
export class AppModule { }
