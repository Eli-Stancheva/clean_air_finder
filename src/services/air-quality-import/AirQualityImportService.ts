import pLimit from 'p-limit'
import { Injectable, Logger } from '@nestjs/common'
import { DateUtils } from '../../common/utils'
import { ImportStatus } from '../../common/models'
import { DailyCityAggregation, EligibleSensor } from './models'
import { AirQualityDataValidator } from './AirQualityDataValidator'
import { SensorCommunityApiClient } from '../../clients/sensor-community'
import { IMPORT_CONCURRENCY } from '../../clients/sensor-community/constants'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../common/database/repositories'

@Injectable()
export class AirQualityImportService {
    private readonly logger = new Logger(AirQualityImportService.name)
    private isImportRunning = false

    constructor(
        private readonly dataValidator: AirQualityDataValidator,
        private readonly importHistoryRepository: ImportHistoryRepository,
        private readonly sensorCommunityApiClient: SensorCommunityApiClient,
        private readonly dailyAirQualityRepository: DailyAirQualityRepository,
    ) { }

    async importDay(date: string, sensors: EligibleSensor[]): Promise<void> {
        if (await this.importHistoryRepository.isDateImported(date)) {
            this.logger.log(`Date ${date} is already imported. Skipping.`)
            return
        }

        this.logger.log(`Starting import for date: ${date}`)
        await this.importHistoryRepository.updateImportStatus(date, ImportStatus.pending)

        try {
            const dailyAggregations = await this.aggregateDay(date, sensors)

            if (!dailyAggregations.length) {
                throw new Error(`No air quality data found for ${date}`)
            }

            await this.dailyAirQualityRepository.manager.transaction(async manager => {
                await this.dailyAirQualityRepository.updateDailyAggregations(dailyAggregations, manager)
                await this.importHistoryRepository.updateImportStatus(date, ImportStatus.success, undefined, manager)
            })

            this.logger.log(`Successfully imported ${dailyAggregations.length} city aggregations for ${date}`)
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error)
            await this.importHistoryRepository.updateImportStatus(date, ImportStatus.failed, errorMessage)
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

            const { sensor, location } = data

            const cityLocation = this.dataValidator.resolveCityLocation(location.latitude, location.longitude)

            if (!cityLocation) {
                continue
            }

            eligibleSensors.set(sensor.id, {
                sensorId: sensor.id,
                sensorType: sensor.sensorType.name,
                latitude: cityLocation.latitude,
                longitude: cityLocation.longitude,
                city: cityLocation.city.name
            })
        }

        return [...eligibleSensors.values()]
    }

    async aggregateDay(date: string, sensors: EligibleSensor[]): Promise<DailyCityAggregation[]> {
        const dailyAggregations = new Map<string, DailyCityAggregation>()
        const limit = pLimit(IMPORT_CONCURRENCY)

        const results = await Promise.allSettled(
            sensors.map(sensor => limit(() => this.aggregateSensor(date, sensor, dailyAggregations)))
        )

        for (const result of results) {
            if (result.status === 'rejected') {
                throw result.reason
            }
        }

        return [...dailyAggregations.values()]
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
        } finally {
            this.isImportRunning = false
        }
    }

    private async aggregateSensor(date: string, sensor: EligibleSensor, dailyAggregations: Map<string, DailyCityAggregation>): Promise<void> {
        const records = await this.sensorCommunityApiClient.getHistoricalSensorData(date, sensor.sensorId, sensor.sensorType)

        if (!records?.length) {
            return
        }

        for (const record of records) {
            const { timestamp, latitude, longitude, P2 } = record

            if (!timestamp?.startsWith(date)) {
                continue
            }

            const location = this.dataValidator.resolveCityLocation(latitude, longitude)

            if (!location) {
                continue
            }

            const pm25 = this.dataValidator.parsePm25(P2)

            if (pm25 === null) {
                continue
            }

            const city = location.city.name

            const cityAggregation = dailyAggregations.get(city) ?? {
                city,
                date,
                pm25Sum: 0,
                sampleCount: 0
            }

            cityAggregation.pm25Sum += pm25
            cityAggregation.sampleCount++

            dailyAggregations.set(city, cityAggregation)
        }
    }

    private async getDatesToImport(): Promise<string[]> {
        const dates = DateUtils.getLastThreeMonthsDates()
        const importedDates = await this.importHistoryRepository.findByStatusAndDateBetween(dates[0], dates[dates.length - 1], ImportStatus.success)
        const importedDateSet = new Set(importedDates.map(record => record.date))

        return dates.filter(date => !importedDateSet.has(date))
    }
}
