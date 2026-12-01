import { parse } from 'csv-parse/sync'
import { Injectable, Logger } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { SensorCsvData, SensoreData } from "./models"

@Injectable()
export class SensorCommunityApiClient {
    private readonly apiUrl: string
    private readonly archiveUrl: string
    private readonly requestTimeout = 30000 // 30 seconds
    private readonly logger = new Logger(SensorCommunityApiClient.name)

    constructor(private readonly configService: ConfigService) {
        this.apiUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_API_URL')
        this.archiveUrl = this.configService.getOrThrow<string>('SENSOR_COMMUNITY_ARCHIVE_URL')
    }

    async getCurrentSensorData(): Promise<SensoreData[]> {
        const url = `${this.apiUrl}/filter/country=BG`
        const sensorDataResponse = await this.fetchWithTimeout(url)

        this.validateApiResponse(sensorDataResponse, url)

        const data = await sensorDataResponse.json()
        if (!Array.isArray(data)) {
            throw new Error(`Unexpected response format for current sensor data: ${JSON.stringify(data)}`)
        }

        return data as SensoreData[]
    }


    async getHistoricalSensorData(date: string, sensorId: number, sensorType: string): Promise<SensorCsvData[] | null> {
        const url = `${this.archiveUrl}/${date}/${date}_${sensorType.toLowerCase()}_sensor_${sensorId}.csv`
        const historicalDataResponse = await this.fetchWithTimeout(url)

        if (historicalDataResponse.status === 404) {
            this.logger.warn(`Historical sensor data not found for date: ${date}, sensorId: ${sensorId}, sensorType: ${sensorType}`)
            return null
        }

        this.validateApiResponse(historicalDataResponse, url)

        const csv = await historicalDataResponse.text()
        return this.parseCsv(csv)
    }

    private async fetchWithTimeout(url: string): Promise<Response> {
        return await fetch(url, { signal: AbortSignal.timeout(this.requestTimeout) })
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

        return records.map(row => this.mapCSsvRecord(row))
    }

    private validateHeaders(headers: string[]): string[] {
        const requiredColumns = ['sensor_id', 'sensor_type', 'location', 'lat', 'lon', 'timestamp', 'P2']
        const missingColumns = requiredColumns.filter(col => !headers.includes(col))

        if (missingColumns.length > 0) {
            throw new Error(`Missing required columns in CSV: ${missingColumns.join(', ')}`)
        }

        return headers
    }

    private mapCSsvRecord(row: Record<string, string>): SensorCsvData {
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
}