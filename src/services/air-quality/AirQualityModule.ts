import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AirQualityService } from './AirQualityService'
import { AirQualityController } from './AirQualityController'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ImportHistoryEntity,
      DailyAirQualityEntity,
    ])],
  providers: [AirQualityService],
  controllers: [AirQualityController]
})
export class AirQualityModule { }
