import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ScheduleModule } from '@nestjs/schedule'
import { AirQualityImportService } from './AirQualityImportService'
import { SensorCommunityApiClient, SensorCommunityModule } from '../../clients/sensor-community'
import { AirQualityDataValidator } from './AirQualityDataValidator'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'
import { AirQualityImportScheduler } from './cronJob/AirQualityImportScheduler'
import { DailyAirQualityRepository, ImportHistoryRepository } from 'src/common/database/repositories'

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
