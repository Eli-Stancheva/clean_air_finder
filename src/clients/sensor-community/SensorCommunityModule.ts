import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { SensorCommunityApiClient } from './SensorCommunityApiClient'

@Module({
    imports: [ConfigModule],
    providers: [SensorCommunityApiClient],
    exports: [SensorCommunityApiClient],
})
export class SensorCommunityModule { }
