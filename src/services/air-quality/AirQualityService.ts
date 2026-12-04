import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CITIES } from '../../common/constants'
import { DateUtils } from '../../common/utils'
import { AirQualityResponse, CityAirQuality } from './models'
import { DailyAirQualityEntity } from '../../common/database/entities'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../common/database/repositories'

@Injectable()
export class AirQualityService {
    constructor(
        private readonly importHistoryRepository: ImportHistoryRepository,
        private readonly dailyAirQualityRepository: DailyAirQualityRepository,
    ) { }

    async getAirQuality(from: string, to: string): Promise<AirQualityResponse> {
        this.validateDates(from, to)

        await this.validateAvailableData(from, to)

        const dailyAirQuality = await this.dailyAirQualityRepository.findByPeriod(from, to)
        const expectedDays = DateUtils.getDaysBetween(from, to)
        const ranking = this.calculateRanking(dailyAirQuality, expectedDays)
        const cleanestCity = ranking.find(city => city.pm25 !== null)

        if (!cleanestCity) {
            throw new NotFoundException('No air quality data found for this period')
        }

        return { from, to, cleanestCity, ranking }
    }

    private calculateRanking(records: DailyAirQualityEntity[], expectedDays: number): CityAirQuality[] {
        const ranking = CITIES.map(city => {
            const cityRecords = records.filter(record => record.city === city.name && record.sampleCount > 0)

            if (cityRecords.length !== expectedDays) {
                return {
                    city: city.name,
                    pm25: null
                }
            }

            let pm25Sum = 0
            let sampleCount = 0

            for (const record of cityRecords) {
                pm25Sum += record.pm25Sum
                sampleCount += record.sampleCount
            }

            return {
                city: city.name,
                pm25: sampleCount > 0 ? pm25Sum / sampleCount : null
            }
        })

        return ranking.sort((a, b) => (a.pm25 ?? Infinity) - (b.pm25 ?? Infinity))
    }

    private validateDates(from: string, to: string): void {
        if (!DateUtils.isValidDate(from) || !DateUtils.isValidDate(to)) {
            throw new BadRequestException('Both from and to must be valid dates in yyyy-MM-dd format')
        }

        if (from > to) {
            throw new BadRequestException('Start date cannot be after end date')
        }
    }

    private async validateAvailableData(from: string, to: string) {
        const expectedDays = DateUtils.getDaysBetween(from, to)
        const importedDays = await this.importHistoryRepository.countImportedDaysBetween(from, to)

        if (importedDays !== expectedDays) {
            throw new NotFoundException(`Data is unavailable for the entire requested period.`)
        }
    }
}
