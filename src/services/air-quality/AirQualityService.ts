import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Between, Repository } from 'typeorm'
import { InjectRepository } from '@nestjs/typeorm'
import { CITIES } from '../../common/constants'
import { DateUtils } from '../../common/utils'
import { AirQualityResponse, CityAirQuality } from './models'
import { ImportHistoryEntity, DailyAirQualityEntity } from '../../common/database/entities'
import { ImportStatus } from '../../common/models'

@Injectable()
export class AirQualityService {
    constructor(
        @InjectRepository(DailyAirQualityEntity)
        private readonly dailyAirQualityRepository: Repository<DailyAirQualityEntity>,
        @InjectRepository(ImportHistoryEntity)
        private readonly importHistoryRepository: Repository<ImportHistoryEntity>
    ) { }

    async getAirQuality(from: string, to: string): Promise<AirQualityResponse> {
        this.validateDates(from, to)

        await this.validateAvailableData(from, to)

        const dailyAirQuality = await this.dailyAirQualityRepository.find({
            where: { date: Between(from, to) }
        })

        const ranking = this.calculateRanking(dailyAirQuality)
        const cleanestCity = ranking.find(city => city.pm25 !== null)

        if (!cleanestCity) {
            throw new NotFoundException('No air quality data found for this period')
        }

        return { from, to, cleanestCity, ranking }
    }

    private calculateRanking(records: DailyAirQualityEntity[]): CityAirQuality[] {
        const ranking = CITIES.map(city => {
            const cityRecords = records.filter(record => record.city === city.name)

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
        const importedDays = await this.importHistoryRepository.count({
            where: {
                date: Between(from, to),
                status: ImportStatus.success
            }
        })

        if (importedDays !== expectedDays) {
            throw new NotFoundException(`Data is unavailable for the entire requested period.`)
        }
    }
}
