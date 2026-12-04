import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AirQualityService } from './AirQualityService'
import { AirQualityController } from './AirQualityController'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../common/database/repositories'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ImportHistoryEntity,
      DailyAirQualityEntity,
    ])],
  providers: [
    AirQualityService,
    ImportHistoryRepository,
    DailyAirQualityRepository,
  ],
  controllers: [AirQualityController]
})
export class AirQualityModule { }
