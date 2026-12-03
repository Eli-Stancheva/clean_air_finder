import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { AirQualityImportService } from '../services/air-quality-import/AirQualityImportService'

async function bootstrap(): Promise<void> {
    const app = await NestFactory.createApplicationContext(AppModule) //инициализираме NestJS и връзката с базата

    try {
        const importService = app.get(AirQualityImportService) //взимаме инстанцията на AirQualityImportService

        await importService.importHistoricalData() //стартираме импорта на всички липсващи дати
    } finally {
        await app.close() //затваряме приложението и връзката с базата след приключване
    }
}

bootstrap().catch(error => {
    console.error(error)
    process.exitCode = 1
})