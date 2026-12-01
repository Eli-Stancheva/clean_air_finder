import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { SensorCommunityApiClient } from '../../clients/sensor-community'

@Injectable()
export class AirQualityImportService implements OnModuleInit {
    private readonly logger = new Logger(AirQualityImportService.name)

    constructor(private readonly sensorCommunityApiClient: SensorCommunityApiClient) { }

    async onModuleInit(): Promise<void> {
    }
}
