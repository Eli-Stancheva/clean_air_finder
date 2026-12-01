import { Module } from '@nestjs/common';
import { DataImportService } from './data-import.service';

@Module({
  providers: [DataImportService]
})
export class DataImportModule {}
