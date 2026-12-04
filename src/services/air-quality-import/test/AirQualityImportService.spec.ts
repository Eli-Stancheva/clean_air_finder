import { EntityManager } from 'typeorm'
import { AirQualityImportService } from '../AirQualityImportService'
import { AirQualityDataValidator } from '../AirQualityDataValidator'
import { EligibleSensor } from '../models'
import { ImportStatus } from '../../../common/models'
import { DateUtils } from '../../../common/utils'
import { SensorCommunityApiClient } from '../../../clients/sensor-community'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../../common/database/repositories'

describe(AirQualityImportService, () => {
    const DATE = '2026-12-01'
    const NEXT_DATE = '2026-12-02'

    const dataValidator = new AirQualityDataValidator()
    const transactionManager = {} as EntityManager

    const importHistoryRepository = {
        isDateImported: jest.fn(),
        updateImportStatus: jest.fn(),
        findByStatusAndDateBetween: jest.fn()
    }

    const dailyAirQualityRepository = {
        updateDailyAggregations: jest.fn(),
        manager: {
            transaction: jest.fn()
        }
    }

    const sensorCommunityApiClient = {
        getCurrentSensorData: jest.fn(),
        getHistoricalSensorData: jest.fn()
    }

    let service: AirQualityImportService

    beforeEach(() => {
        jest.resetAllMocks()

        importHistoryRepository.isDateImported.mockResolvedValue(false)
        importHistoryRepository.updateImportStatus.mockResolvedValue(undefined)
        importHistoryRepository.findByStatusAndDateBetween.mockResolvedValue([])

        dailyAirQualityRepository.updateDailyAggregations.mockResolvedValue(undefined)

        sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([])
        sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([])

        dailyAirQualityRepository.manager.transaction.mockImplementation(
            async callback => callback(transactionManager)
        )

        jest.spyOn(DateUtils, 'getLastThreeMonthsDates').mockReturnValue([DATE, NEXT_DATE])

        service = new AirQualityImportService(
            dataValidator,
            importHistoryRepository as unknown as ImportHistoryRepository,
            sensorCommunityApiClient as unknown as SensorCommunityApiClient,
            dailyAirQualityRepository as unknown as DailyAirQualityRepository
        )
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    function createEligibleSensor(sensorId = 1): EligibleSensor {
        return {
            sensorId,
            sensorType: 'SDS011',
            latitude: 42.6977,
            longitude: 23.3219,
            city: 'Sofia'
        }
    }

    function createSensorData(
        id = 1,
        indoor = 0,
        valueType = 'P2',
        latitude = '42.6977',
        longitude = '23.3219'
    ) {
        return {
            sensor: {
                id,
                sensorType: {
                    name: 'SDS011'
                }
            },
            location: {
                indoor,
                latitude,
                longitude
            },
            sensorDataValues: [{ valueType, value: '10' }]
        }
    }

    function createCsvRecord({
        P2 = '10',
        timestamp = `${DATE} 12:00:00`,
        latitude = '42.6977',
        longitude = '23.3219'
    } = {}) {
        return {
            timestamp,
            latitude,
            longitude,
            P2
        }
    }

    describe('getEligibleSensors', () => {
        it('should return unique eligible sensors', async () => {
            // Arrange
            sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([
                createSensorData(1),
                createSensorData(1),
                createSensorData(2)
            ])

            // Act
            const result = await service.getEligibleSensors()

            // Assert
            expect(result).toEqual([createEligibleSensor(1), createEligibleSensor(2)])
        })

        it('should exclude indoor sensors', async () => {
            sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([
                createSensorData(1, 1)
            ])

            const result = await service.getEligibleSensors()

            expect(result).toEqual([])
        })

        it('should exclude sensors without PM2.5 measurements', async () => {
            sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([
                createSensorData(1, 0, 'P1')
            ])

            const result = await service.getEligibleSensors()

            expect(result).toEqual([])
        })

        it('should exclude sensors outside supported cities', async () => {
            sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([
                createSensorData(1, 0, 'P2', '0', '0')
            ])

            const result = await service.getEligibleSensors()

            expect(result).toEqual([])
        })
    })


    describe('aggregateDay', () => {
        it('should aggregate measurements from multiple sensors in the same city', async () => {
            // Arrange
            sensorCommunityApiClient.getHistoricalSensorData
                .mockResolvedValueOnce([
                    createCsvRecord({ P2: '10' }),
                    createCsvRecord({ P2: '20' })
                ])
                .mockResolvedValueOnce([
                    createCsvRecord({ P2: '30' })
                ])

            // Act
            const result = await service.aggregateDay(DATE, [
                createEligibleSensor(1),
                createEligibleSensor(2)
            ])

            // Assert
            expect(result).toEqual([
                {
                    city: 'Sofia',
                    date: DATE,
                    pm25Sum: 60,
                    sampleCount: 3
                }
            ])
        })

        it('should aggregate measurements separately for each city', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([
                createCsvRecord({ P2: '20' }),
                createCsvRecord({
                    latitude: '43.2141',
                    longitude: '27.9147',
                    P2: '5'
                })
            ])

            const result = await service.aggregateDay(DATE, [
                createEligibleSensor()
            ])

            expect(result).toHaveLength(2)

            expect(result).toEqual(expect.arrayContaining([
                {
                    city: 'Sofia',
                    date: DATE,
                    pm25Sum: 20,
                    sampleCount: 1
                },
                {
                    city: 'Varna',
                    date: DATE,
                    pm25Sum: 5,
                    sampleCount: 1
                }
            ]))
        })

        it('should ignore invalid measurements and accept zero', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([
                createCsvRecord({ P2: '10' }),
                createCsvRecord({ P2: '0' }),
                createCsvRecord({ P2: '-5' }),
                createCsvRecord({ P2: 'invalid' }),
                createCsvRecord({ P2: '' }),
                createCsvRecord({ timestamp: `${NEXT_DATE} 12:00:00` }),
                createCsvRecord({ latitude: '0', longitude: '0' })
            ])

            const result = await service.aggregateDay(DATE, [
                createEligibleSensor()
            ])

            expect(result).toEqual([
                {
                    city: 'Sofia',
                    date: DATE,
                    pm25Sum: 10,
                    sampleCount: 2
                }
            ])
        })

        it('should skip missing historical sensor data', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue(null)

            const result = await service.aggregateDay(DATE, [
                createEligibleSensor()
            ])

            expect(result).toEqual([])
        })

        it('should reject aggregation when a sensor request fails', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockRejectedValue(new Error('Network error'))

            await expect(service.aggregateDay(DATE, [createEligibleSensor()])).rejects.toThrow('Network error')
        })
    })

    describe('importDay', () => {
        it('should skip an already imported date', async () => {
            importHistoryRepository.isDateImported.mockResolvedValue(true)

            await service.importDay(DATE, [createEligibleSensor()])

            expect(sensorCommunityApiClient.getHistoricalSensorData).not.toHaveBeenCalled()
            expect(importHistoryRepository.updateImportStatus).not.toHaveBeenCalled()
            expect(dailyAirQualityRepository.manager.transaction).not.toHaveBeenCalled()
        })

        it('should save daily aggregations and mark import as successful', async () => {
            // Arrange
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([
                createCsvRecord({ P2: '10' }),
                createCsvRecord({ P2: '20' })
            ])

            // Act
            await service.importDay(DATE, [createEligibleSensor()])

            // Assert
            expect(importHistoryRepository.updateImportStatus).toHaveBeenNthCalledWith(1, DATE, ImportStatus.pending)
            expect(dailyAirQualityRepository.manager.transaction).toHaveBeenCalledTimes(1)
            expect(dailyAirQualityRepository.updateDailyAggregations).toHaveBeenCalledWith(
                [
                    {
                        city: 'Sofia',
                        date: DATE,
                        pm25Sum: 30,
                        sampleCount: 2
                    }
                ],
                transactionManager
            )

            expect(importHistoryRepository.updateImportStatus).toHaveBeenNthCalledWith(2, DATE, ImportStatus.success, undefined, transactionManager)
        })

        it('should mark import as failed when no measurements are available', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([])

            await expect(service.importDay(DATE, [createEligibleSensor()])).rejects.toThrow(`No air quality data found for ${DATE}`)

            expect(importHistoryRepository.updateImportStatus).toHaveBeenCalledWith(DATE, ImportStatus.failed, `No air quality data found for ${DATE}`)

            expect(dailyAirQualityRepository.manager.transaction).not.toHaveBeenCalled()
        })

        it('should mark import as failed when saving aggregations fails', async () => {
            sensorCommunityApiClient.getHistoricalSensorData.mockResolvedValue([createCsvRecord()])
            dailyAirQualityRepository.updateDailyAggregations.mockRejectedValue(new Error('Database error'))

            await expect(service.importDay(DATE, [createEligibleSensor()])).rejects.toThrow('Database error')

            expect(importHistoryRepository.updateImportStatus).toHaveBeenCalledWith(DATE, ImportStatus.failed, 'Database error')
            expect(importHistoryRepository.updateImportStatus).not.toHaveBeenCalledWith(DATE, ImportStatus.success, undefined, transactionManager)
        })
    })

    describe('importHistoricalData', () => {
        it('should import only missing dates', async () => {
            // Arrange
            importHistoryRepository.findByStatusAndDateBetween.mockResolvedValue([{ date: DATE }])
            sensorCommunityApiClient.getCurrentSensorData.mockResolvedValue([createSensorData()])

            const importDaySpy = jest.spyOn(service, 'importDay').mockResolvedValue(undefined)

            // Act
            await service.importHistoricalData()

            // Assert
            expect(importDaySpy).toHaveBeenCalledTimes(1)
            expect(importDaySpy).toHaveBeenCalledWith(NEXT_DATE, [createEligibleSensor()])
        })

        it('should prevent multiple imports from running concurrently', async () => {
            importHistoryRepository.findByStatusAndDateBetween.mockResolvedValue([{ date: DATE }, { date: NEXT_DATE }])

            await Promise.all([
                service.importHistoricalData(),
                service.importHistoricalData()
            ])

            expect(importHistoryRepository.findByStatusAndDateBetween).toHaveBeenCalledTimes(1)
        })

        it('should allow another import when there are no missing dates', async () => {
            importHistoryRepository.findByStatusAndDateBetween
                .mockResolvedValue([
                    { date: DATE },
                    { date: NEXT_DATE }
                ])

            await service.importHistoricalData()
            await service.importHistoricalData()

            expect(importHistoryRepository.findByStatusAndDateBetween).toHaveBeenCalledTimes(2)
        })

        it('should release the import lock after an error', async () => {
            importHistoryRepository.findByStatusAndDateBetween
                .mockRejectedValueOnce(new Error('Database error'))
                .mockResolvedValue([
                    { date: DATE },
                    { date: NEXT_DATE }
                ])

            await expect(service.importHistoricalData()).rejects.toThrow('Database error')

            await service.importHistoricalData()

            expect(importHistoryRepository.findByStatusAndDateBetween).toHaveBeenCalledTimes(2)
        })
    })
})
