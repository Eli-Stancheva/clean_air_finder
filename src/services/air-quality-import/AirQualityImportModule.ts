import { Module } from '@nestjs/common'
import { AirQualityImportService } from './AirQualityImportService'
import { SensorCommunityModule } from '../../clients/sensor-community'

@Module({
  imports: [SensorCommunityModule],
  providers: [AirQualityImportService]
})
export class AirQualityImportModule { }
