import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AirQualityImportService } from './AirQualityImportService'
import { SensorCommunityModule } from '../../clients/sensor-community'
import { AirQualityDataValidator } from './AirQualityDataValidator'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'

@Module({
  imports: [
    SensorCommunityModule,
    TypeOrmModule.forFeature([
      DailyAirQualityEntity,
      ImportHistoryEntity
    ])
  ],
  providers: [
    AirQualityImportService,
    AirQualityDataValidator
  ]
})
export class AirQualityImportModule { }
