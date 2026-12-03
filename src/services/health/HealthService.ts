import { DataSource } from 'typeorm'
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name)

  constructor(
    private readonly dataSource: DataSource
  ) { }

  async checkHealth(): Promise<{ status: string, database: string }> {
    try {
      await this.dataSource.query('SELECT 1') // run small sql query to check is the DB alive. DataSource - manages the database connection
      return { status: 'ok', database: 'up' }
    } catch (error) {
      this.logger.error('Database health check failed', error)

      throw new ServiceUnavailableException({ status: 'error', database: 'down' })
    }
  }
}
