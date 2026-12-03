import { Controller, Get, Query } from '@nestjs/common'
import { AirQualityService } from './AirQualityService'
import { DailyAirQualityEntity } from 'src/common/database/entities'
import { AirQualityResponse } from './models'

@Controller('air-quality')
export class AirQualityController {
    constructor(
        private readonly airQualityService: AirQualityService
    ) { }

    @Get()
    async getAirQuality(
        @Query('from') from: string,
        @Query('to') to: string,
    ): Promise<AirQualityResponse> {
        return this.airQualityService.getAirQuality(from, to)
    }
} 