import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './common/database/database.module';
import { SensorCommunityModule } from './clients/sensor-community/sensor-community.module';
import { AirQualityModule } from './services/air-quality/air-quality.module';
import { DataImportModule } from './services/data-import/data-import.module';
import { HealthModule } from './services/health/health.module';

@Module({
  imports: [AirQualityModule, DatabaseModule, SensorCommunityModule, DataImportModule, HealthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
