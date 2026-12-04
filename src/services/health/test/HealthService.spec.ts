import { DataSource } from 'typeorm'
import { ServiceUnavailableException } from '@nestjs/common'
import { HealthService } from '../HealthService'

describe(HealthService, () => {
  const dataSource = {
    query: jest.fn()
  }

  let healthService: HealthService

  beforeEach(() => {
    jest.resetAllMocks()

    healthService = new HealthService(dataSource as unknown as DataSource)
  })

  it('should return healthy status when the database is available', async () => {
    // Arrange
    dataSource.query.mockResolvedValue([{ result: 1 }])

    // Act
    const result = await healthService.checkHealth()

    // Assert
    expect(result).toEqual({ status: 'ok', database: 'up' })
  })

  it('should execute a database health check query', async () => {
    // Arrange
    dataSource.query.mockResolvedValue([])

    // Act
    await healthService.checkHealth()

    // Assert
    expect(dataSource.query).toHaveBeenCalledTimes(1)
    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1')
  })

  it('should throw ServiceUnavailableException when the database is unavailable', async () => {
    // Arrange
    dataSource.query.mockRejectedValue(new Error('Connection failed'))

    // Act & Assert
    await expect(healthService.checkHealth()).rejects.toThrow(ServiceUnavailableException)
  })

  it('should return database down status when the database is unavailable', async () => {
    // Arrange
    dataSource.query.mockRejectedValue(new Error('Connection failed'))

    // Act & Assert
    await expect(healthService.checkHealth()).rejects.toMatchObject({
      status: 503,
      response: {
        status: 'error',
        database: 'down'
      }
    })
  })
})