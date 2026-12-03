import { parse } from 'csv-parse/sync'
import { Injectable, Logger } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { SensorCsvData, SensorData } from "./models"

@Injectable()
export class SensorCommunityApiClient {
    private readonly apiUrl: string
    private readonly archiveUrl: string
    private readonly requestTimeout = 30000 // 30 seconds
    private readonly maxAttempts = 4
    private readonly retryDelay = 2000
    private readonly logger = new Logger(SensorCommunityApiClient.name)

    constructor(private readonly configService: ConfigService) {
        this.apiUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_API_URL')
        this.archiveUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_ARCHIVE_URL')
    }

    async getCurrentSensorData(): Promise<SensorData[]> {
        const url = `${this.apiUrl}/filter/country=BG`
        const { response, body } = await this.fetchWithTimeout(url)

        this.validateApiResponse(response, url)

        const data = JSON.parse(body)
        if (!Array.isArray(data)) {
            throw new Error(`Unexpected response format for current sensor data: ${JSON.stringify(data)}`)
        }

        return data.map(record => this.mapSensorData(record))
    }


    async getHistoricalSensorData(date: string, sensorId: number, sensorType: string): Promise<SensorCsvData[] | null> {
        const url = `${this.archiveUrl}/${date}/${date}_${sensorType.toLowerCase()}_sensor_${sensorId}.csv`
        const { response, body } = await this.fetchWithTimeout(url)

        if (response.status === 404) {
            this.logger.warn(`Historical sensor data not found for date: ${date}, sensorId: ${sensorId}, sensorType: ${sensorType}`)
            return null
        }

        this.validateApiResponse(response, url)
        return this.parseCsv(body)
    }

    private async fetchWithTimeout(url: string): Promise<{ response: Response, body: string }> {
        for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
            try {
                const response = await fetch(url, { signal: AbortSignal.timeout(this.requestTimeout) })
                const body = await response.text()
                return { response, body }
            } catch (error) {
                if (attempt === this.maxAttempts) {
                    throw error
                }

                this.logger.warn(`Request failed. Attempt ${attempt}/${this.maxAttempts}. URL: ${url}`)

                await new Promise(resolve => setTimeout(resolve, this.retryDelay))
            }
        }
        throw new Error(`Request failed: ${url}`)

    }

    private validateApiResponse(response: Response, url: string): void {
        if (!response.ok) {
            throw new Error(`Request failed: ${response.status} ${response.statusText}. URL: ${url}`)
        }
    }

    private parseCsv(csv: string): SensorCsvData[] {
        const records: Record<string, string>[] = parse(csv, {
            columns: (headers: string[]) => this.validateHeaders(headers), delimiter: ';', skip_empty_lines: true, trim: true, bom: true,
        })

        return records.map(row => this.mapCsvRecord(row))
    }

    private validateHeaders(headers: string[]): string[] {
        const requiredColumns = ['sensor_id', 'sensor_type', 'location', 'lat', 'lon', 'timestamp', 'P2']
        const missingColumns = requiredColumns.filter(col => !headers.includes(col))

        if (missingColumns.length > 0) {
            throw new Error(`Missing required columns in CSV: ${missingColumns.join(', ')}`)
        }

        return headers
    }

    private mapCsvRecord(row: Record<string, string>): SensorCsvData {
        return {
            sensorId: row.sensor_id,
            sensorType: row.sensor_type,
            location: row.location,
            latitude: row.lat,
            longitude: row.lon,
            timestamp: row.timestamp,
            P2: row.P2,
        }
    }

    private mapSensorData(data): SensorData {
        return {
            id: data.id,
            timestamp: data.timestamp,
            sensor: {
                id: data.sensor.id,
                sensorType: {
                    id: data.sensor.sensor_type.id,
                    name: data.sensor.sensor_type.name
                }
            },
            location: {
                id: data.location.id,
                indoor: data.location.indoor,
                country: data.location.country,
                latitude: data.location.latitude,
                longitude: data.location.longitude
            },
            sensorDataValues: data.sensordatavalues.map(value => ({
                valueType: value.value_type,
                value: value.value
            }))
        }
    }
}