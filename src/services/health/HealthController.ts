import { Controller, Get } from '@nestjs/common'
import { HealthService } from './HealthService'

@Controller('health')
export class HealthController {
    constructor(
        private readonly healthService: HealthService
    ) { }

    @Get()
    async checkHealth() {
        return this.healthService.checkHealth()
    }
}
