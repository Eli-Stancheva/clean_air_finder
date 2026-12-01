import { Module } from '@nestjs/common';
import { AirQualityService } from './air-quality.service';
import { AirQualityController } from './air-quality.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailyAirQualityEntity } from '../../common/database/entities/DailyAirQualityEntity';

@Module({
  imports: [TypeOrmModule.forFeature([DailyAirQualityEntity])],
  providers: [AirQualityService],
  controllers: [AirQualityController]
})
export class AirQualityModule { }
