import { parse } from 'csv-parse/sync'
import { ConfigService } from "@nestjs/config"
import { Injectable, Logger } from "@nestjs/common"
import { SensorCsvData, SensorData } from "./models"
import { SensorDataMapper } from './SensorDataMapper'
import { MAX_ATTEMPTS, REQUEST_TIMEOUT, REQUIRED_CSV_COLUMNS, RETRY_DELAY } from './constants'

@Injectable()
export class SensorCommunityApiClient {
    private readonly apiUrl: string
    private readonly archiveUrl: string

    private readonly logger = new Logger(SensorCommunityApiClient.name)

    constructor(private readonly configService: ConfigService) {
        this.apiUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_API_URL')
        this.archiveUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_ARCHIVE_URL')
    }

    async getCurrentSensorData(): Promise<SensorData[]> {
        const url = `${this.apiUrl}/filter/country=BG`
        const { response, body } = await this.fetchWithRetry(url)

        this.validateApiResponse(response, url)

        const data = JSON.parse(body)
        if (!Array.isArray(data)) {
            throw new Error(`Unexpected response format for current sensor data: ${JSON.stringify(data)}`)
        }

        return data.map(record => SensorDataMapper.mapSensorData(record))
    }


    async getHistoricalSensorData(date: string, sensorId: number, sensorType: string): Promise<SensorCsvData[] | null> {
        const url = `${this.archiveUrl}/${date}/${date}_${sensorType.toLowerCase()}_sensor_${sensorId}.csv`
        const { response, body } = await this.fetchWithRetry(url)

        if (response.status === 404) {
            this.logger.warn(`Historical sensor data not found for date: ${date}, sensorId: ${sensorId}, sensorType: ${sensorType}`)
            return null
        }

        this.validateApiResponse(response, url)
        return this.parseCsv(body)
    }

    private async fetchWithRetry(url: string): Promise<{ response: Response, body: string }> {
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT) })
                const body = await response.text()
                return { response, body }
            } catch (error) {
                if (attempt === MAX_ATTEMPTS) {
                    throw error
                }

                this.logger.warn(`Request failed. Attempt ${attempt}/${MAX_ATTEMPTS}. URL: ${url}`)

                await new Promise(resolve => setTimeout(resolve, RETRY_DELAY))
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
            columns: (headers: string[]) =>
                this.validateHeaders(headers),
            delimiter: ';',
            skip_empty_lines: true,
            trim: true,
            bom: true,
        })

        return records.map(row => SensorDataMapper.mapCsvRecord(row))
    }

    private validateHeaders(headers: string[]): string[] {
        const missingColumns = REQUIRED_CSV_COLUMNS.filter(col => !headers.includes(col))

        if (missingColumns.length > 0) {
            throw new Error(`Missing required columns in CSV: ${missingColumns.join(', ')}`)
        }

        return headers
    }
}