import pLimit from 'p-limit'
import { Between, Repository } from 'typeorm'
import { InjectRepository } from '@nestjs/typeorm'
import { Injectable, Logger } from '@nestjs/common'
import { DateUtils } from '../../common/utils'
import { ImportStatus } from '../../common/models'
import { DailyCityAggregation, EligibleSensor } from './models'
import { AirQualityDataValidator } from './AirQualityDataValidator'
import { SensorCsvData } from '../../clients/sensor-community/models'
import { SensorCommunityApiClient } from '../../clients/sensor-community'
import { DailyAirQualityEntity, ImportHistoryEntity } from '../../common/database/entities'

@Injectable()
export class AirQualityImportService {
    private readonly logger = new Logger(AirQualityImportService.name)
    private readonly concurrency = 5
    private isImportRunning = false

    constructor(
        private readonly dataValidator: AirQualityDataValidator,
        private readonly sensorCommunityApiClient: SensorCommunityApiClient,
        @InjectRepository(DailyAirQualityEntity)
        private readonly dailyAirQualityRepository: Repository<DailyAirQualityEntity>,
        @InjectRepository(ImportHistoryEntity)
        private readonly importHistoryRepository: Repository<ImportHistoryEntity>
    ) { }

    async importDay(date: string, sensors: EligibleSensor[]): Promise<void> {
        if (await this.isDateImported(date)) {
            this.logger.log(`Date ${date} is already imported. Skipping.`)
            return
        }

        this.logger.log(`Starting import for date: ${date}`)
        await this.updateImportStatus(date, ImportStatus.pending)

        try {
            const dailyAggregations = await this.aggregateDay(date, sensors)

            if (!dailyAggregations.length) {
                throw new Error(`No air quality data found for ${date}`)
            }

            await this.dailyAirQualityRepository.manager.transaction(async manager => {
                await manager.upsert(DailyAirQualityEntity, dailyAggregations, ['city', 'date'])
                await manager.upsert(ImportHistoryEntity,
                    {
                        date,
                        status: ImportStatus.success,
                        importedAt: new Date(),
                        errorMessage: null
                    },
                    ['date']
                )
            })

            this.logger.log(`Successfully imported ${dailyAggregations.length} city aggregations for ${date}`)
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error)
            await this.updateImportStatus(date, ImportStatus.failed, errorMessage)
            this.logger.error(`Import failed for ${date}: ${errorMessage}`)
            throw error
        }
    }

    async getEligibleSensors(): Promise<EligibleSensor[]> {
        const sensorData = await this.sensorCommunityApiClient.getCurrentSensorData()
        const eligibleSensors = new Map<number, EligibleSensor>()

        for (const data of sensorData) {
            if (!this.dataValidator.isOutdoorSensor(data) || !this.dataValidator.isPm25Sensor(data)) {
                continue
            }

            const location = this.dataValidator.resolveCityLocation(data.location.latitude, data.location.longitude)

            if (!location) {
                continue
            }

            eligibleSensors.set(data.sensor.id, {
                sensorId: data.sensor.id,
                sensorType: data.sensor.sensorType.name,
                latitude: location.latitude,
                longitude: location.longitude,
                city: location.city.name
            })

        }
        return Array.from(eligibleSensors.values())
    }

    async aggregateDay(
        date: string,
        sensors: EligibleSensor[]
    ): Promise<DailyCityAggregation[]> {
        const dailyAggregations = new Map<string, DailyCityAggregation>()
        const limit = pLimit(this.concurrency)

        const results = await Promise.allSettled(
            sensors.map(sensor => limit(async () => {
                const records = await this.sensorCommunityApiClient
                    .getHistoricalSensorData(
                        date,
                        sensor.sensorId,
                        sensor.sensorType
                    )

                if (!records?.length) {
                    return
                }

                const groupedRecords = this.groupMeasurementsByCity(records, date)

                for (const [city, cityRecords] of groupedRecords) {
                    const { sampleCount, pm25Sum } =
                        this.aggregateMeasurements(cityRecords)

                    if (sampleCount === 0) {
                        continue
                    }

                    const cityAggregation = dailyAggregations.get(city) ?? {
                        city,
                        date,
                        pm25Sum: 0,
                        sampleCount: 0
                    }

                    cityAggregation.pm25Sum += pm25Sum
                    cityAggregation.sampleCount += sampleCount

                    dailyAggregations.set(city, cityAggregation)
                }
            }))
        )

        for (const result of results) {
            if (result.status === 'rejected') {
                throw result.reason
            }
        }

        return Array.from(dailyAggregations.values())
    }

    async importHistoricalData(limit?: number): Promise<void> {
        if (this.isImportRunning) {
            this.logger.warn('Import is already running. Skipping.')
            return
        }

        this.isImportRunning = true

        try {
            const dates = (await this.getDatesToImport()).slice(0, limit)

            if (!dates.length) {
                return
            }

            const sensors = await this.getEligibleSensors()

            for (const date of dates) {
                try {
                    await this.importDay(date, sensors)
                } catch (error) {
                    this.logger.error(`Historical import failed for ${date}`)
                }
            }
        } catch (error) {
            this.isImportRunning = false
        }
    }

    private aggregateMeasurements(records: SensorCsvData[]): { pm25Sum: number, sampleCount: number } {
        let pm25Sum = 0
        let sampleCount = 0

        for (const record of records) {
            const pm25 = this.dataValidator.parsePm25(record.P2)
            if (pm25 === null) {
                continue
            }

            pm25Sum += pm25
            sampleCount++
        }

        return { pm25Sum, sampleCount }
    }

    private groupMeasurementsByCity(records: SensorCsvData[], date: string): Map<string, SensorCsvData[]> {
        const groupedRecords = new Map<string, SensorCsvData[]>()

        for (const record of records) {
            if (!record.timestamp?.startsWith(`${date}`)) {
                continue
            }

            const location = this.dataValidator.resolveCityLocation(record.latitude, record.longitude)
            if (!location) {
                continue
            }

            const cityName = location.city.name
            const cityRecords = groupedRecords.get(cityName) ?? []
            cityRecords.push(record)
            groupedRecords.set(cityName, cityRecords)
        }

        return groupedRecords
    }

    //todo maybe move to another class connected with ImportHistory table 
    private async isDateImported(date: string): Promise<boolean> {
        const history = await this.importHistoryRepository.findOneBy({ date, status: ImportStatus.success })
        return history !== null
    }

    //todo maybe move to another class connected with ImportHistory table 
    private async updateImportStatus(date: string, status: ImportStatus, errorMessage: string | null = null): Promise<void> {
        await this.importHistoryRepository.upsert({
            date,
            status,
            importedAt: status === ImportStatus.success ? new Date() : null,
            errorMessage
        }, ['date'])
    }

    private async getDatesToImport(): Promise<string[]> {
        const dates = DateUtils.getLastThreeMonthsDates()

        const importedDates = await this.importHistoryRepository.find({
            select: {
                date: true
            },
            where: {
                status: ImportStatus.success,
                date: Between(dates[0], dates[dates.length - 1])
            }
        })

        const importedDateSet = new Set(importedDates.map(record => record.date))

        return dates.filter(date => !importedDateSet.has(date))
    }
}
