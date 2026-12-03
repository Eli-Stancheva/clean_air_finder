import { Cron } from "@nestjs/schedule"
import { Injectable } from "@nestjs/common"
import { AirQualityImportService } from "../AirQualityImportService"

@Injectable()
export class AirQualityImportScheduler {
    constructor(
        public readonly airQualityImportService: AirQualityImportService
    ) { }

    @Cron('0 */6 * * *', { timeZone: 'UTC' }) //6 hours
    async importDailyData(): Promise<void> {
        await this.airQualityImportService.importHistoricalData()
    }
}

