import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ScheduleModule } from '@nestjs/schedule'
import { AirQualityImportService } from './AirQualityImportService'
import { SensorCommunityModule } from '../../clients/sensor-community'
import { AirQualityDataValidator } from './AirQualityDataValidator'
import { AirQualityImportScheduler } from './cronJob/AirQualityImportScheduler'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../common/database/repositories'

@Module({
  imports: [
    SensorCommunityModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([
      DailyAirQualityEntity,
      ImportHistoryEntity
    ])
  ],
  providers: [
    AirQualityImportService,
    AirQualityDataValidator,
    AirQualityImportScheduler,
    ImportHistoryRepository,
    DailyAirQualityRepository,
  ]
})
export class AirQualityImportModule { }
