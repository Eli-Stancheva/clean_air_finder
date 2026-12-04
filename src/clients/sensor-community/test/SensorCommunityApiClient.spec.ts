import { ConfigService } from '@nestjs/config'
import { SensorCommunityApiClient } from '../SensorCommunityApiClient'
import { MAX_ATTEMPTS, REQUEST_TIMEOUT } from '../constants'

describe(SensorCommunityApiClient, () => {
    const API_URL = 'https://data.sensor.community/airrohr/v1'
    const ARCHIVE_URL = 'https://archive.sensor.community'
    const DATE = '2026-12-01'
    const SENSOR_ID = 123

    const configService = {
        getOrThrow: jest.fn()
    }

    let fetchMock: jest.SpyInstance
    let client: SensorCommunityApiClient

    beforeEach(() => {
        jest.resetAllMocks()

        configService.getOrThrow
            .mockReturnValueOnce(API_URL)
            .mockReturnValueOnce(ARCHIVE_URL)

        fetchMock = jest.spyOn(globalThis, 'fetch')

        client = new SensorCommunityApiClient(configService as unknown as ConfigService)
    })

    afterEach(() => {
        jest.restoreAllMocks()
        jest.useRealTimers()
    })

    function createSensorData() {
        return {
            id: 1,
            timestamp: `${DATE} 12:00:00`,
            sensor: {
                id: SENSOR_ID,
                sensor_type: {
                    id: 14,
                    name: 'SDS011'
                }
            },
            location: {
                id: 1,
                indoor: 0,
                country: 'BG',
                latitude: '42.6977',
                longitude: '23.3219'
            },
            sensordatavalues: [
                { value_type: 'P2', value: '10' }
            ]
        }
    }

    function createCsvData() {
        return [
            'sensor_id;sensor_type;location;lat;lon;timestamp;P2',
            `123;SDS011;1;42.6977;23.3219;${DATE} 12:00:00;10`,
            `123;SDS011;1;42.6977;23.3219;${DATE} 12:05:00;20`
        ].join('\n')
    }

    describe('getCurrentSensorData', () => {
        it('should fetch and map current sensor data', async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response(JSON.stringify([createSensorData()]))
            )

            // Act
            const result = await client.getCurrentSensorData()

            // Assert
            expect(result).toHaveLength(1)

            expect(result[0].sensor.id).toBe(SENSOR_ID)
            expect(result[0].sensor.sensorType.name).toBe('SDS011')
            expect(result[0].location.indoor).toBe(0)

            expect(result[0].sensorDataValues).toEqual([{ valueType: 'P2', value: '10' }])

            expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/filter/country=BG`, { signal: expect.any(AbortSignal) })
        })

        it('should return an empty array when no sensors are available', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response('[]'))

            // Act
            const result = await client.getCurrentSensorData()

            // Assert
            expect(result).toEqual([])
        })

        it('should reject an unexpected JSON response format', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [] })))

            // Act & Assert
            await expect(client.getCurrentSensorData()).rejects.toThrow('Unexpected response format')
        })

        it('should reject invalid JSON', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response('invalid-json'))

            // Act & Assert
            await expect(client.getCurrentSensorData()).rejects.toThrow(SyntaxError)
        })

        it('should throw an error when the API returns HTTP 500', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response('', { status: 500, statusText: 'Internal Server Error' }))

            // Act & Assert
            await expect(client.getCurrentSensorData()).rejects.toThrow('Request failed: 500')
        })
    })

    describe('getHistoricalSensorData', () => {
        it('should fetch and parse historical CSV data', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response(createCsvData()))

            // Act
            const result = await client.getHistoricalSensorData(DATE, SENSOR_ID, 'SDS011')

            // Assert
            expect(result).toHaveLength(2)

            expect(result?.[0]).toEqual(expect.objectContaining({
                latitude: '42.6977',
                longitude: '23.3219',
                timestamp: `${DATE} 12:00:00`,
                P2: '10'
            }))

            expect(result?.[1].P2).toBe('20')

            expect(fetchMock).toHaveBeenCalledWith(`${ARCHIVE_URL}/${DATE}/${DATE}_sds011_sensor_${SENSOR_ID}.csv`, { signal: expect.any(AbortSignal) }
            )
        })

        it('should return null when a historical file is not found', async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response('', { status: 404 }))

            // Act
            const result = await client.getHistoricalSensorData(DATE, SENSOR_ID, 'SDS011')

            // Assert
            expect(result).toBeNull()
            expect(fetchMock).toHaveBeenCalledTimes(1)
        })

        it('should reject CSV files with missing required columns', async () => {
            // Arrange
            const csv = [
                'sensor_id;sensor_type;location;lat;lon;timestamp',
                `123;SDS011;1;42.6977;23.3219;${DATE} 12:00:00`
            ].join('\n')

            fetchMock.mockResolvedValue(new Response(csv))

            // Act & Assert
            await expect(
                client.getHistoricalSensorData(DATE, SENSOR_ID, 'SDS011')
            ).rejects.toThrow('Missing required columns in CSV: P2')
        })

        it('should throw an error when the archive returns HTTP 503', async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response('', {
                    status: 503,
                    statusText: 'Service Unavailable'
                })
            )

            // Act & Assert
            await expect(
                client.getHistoricalSensorData(DATE, SENSOR_ID, 'SDS011')
            ).rejects.toThrow('Request failed: 503')
        })
    })

    describe('retry mechanism', () => {
        it('should retry a failed network request', async () => {
            // Arrange
            jest.useFakeTimers()

            fetchMock
                .mockRejectedValueOnce(new Error('Network error'))
                .mockResolvedValueOnce(new Response('[]'))

            // Act
            const request = client.getCurrentSensorData()

            await jest.runAllTimersAsync()

            const result = await request

            // Assert
            expect(result).toEqual([])
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('should retry when reading the response body fails', async () => {
            // Arrange
            jest.useFakeTimers()

            const response = new Response('[]')

            jest.spyOn(response, 'text')
                .mockRejectedValue(new Error('Failed to read response'))

            fetchMock
                .mockResolvedValueOnce(response)
                .mockResolvedValueOnce(new Response('[]'))

            // Act
            const request = client.getCurrentSensorData()

            await jest.runAllTimersAsync()

            const result = await request

            // Assert
            expect(result).toEqual([])
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('should stop retrying after the maximum number of attempts', async () => {
            // Arrange
            jest.useFakeTimers()

            fetchMock.mockRejectedValue(new Error('Network error'))

            // Act
            const request = client.getCurrentSensorData()

            const assertion = expect(request).rejects.toThrow('Network error')

            await jest.runAllTimersAsync()

            // Assert
            await assertion

            expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS)
        })

        it('should apply a request timeout', async () => {
            // Arrange
            const timeoutSpy = jest.spyOn(AbortSignal, 'timeout')
            fetchMock.mockResolvedValue(new Response('[]'))

            // Act
            await client.getCurrentSensorData()

            // Assert
            expect(timeoutSpy).toHaveBeenCalledWith(REQUEST_TIMEOUT)
        })
    })
})