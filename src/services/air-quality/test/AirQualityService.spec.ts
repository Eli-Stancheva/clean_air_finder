import { BadRequestException, NotFoundException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { AirQualityService } from '../AirQualityService'
import { DailyAirQualityRepository, ImportHistoryRepository } from '../../../common'

describe('AirQualityService', () => {
  let airQualityService: AirQualityService

  const dailyAirQualityRepository = {
    findByPeriod: jest.fn()
  }

  const importHistoryRepository = {
    countImportedDaysBetween: jest.fn()
  }

  beforeEach(async () => {
    jest.resetAllMocks()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AirQualityService,
        {
          provide: DailyAirQualityRepository,
          useValue: dailyAirQualityRepository
        },
        {
          provide: ImportHistoryRepository,
          useValue: importHistoryRepository
        }
      ]
    }).compile()

    airQualityService = module.get<AirQualityService>(AirQualityService)
  })

  it.each([
    ['2026-02-30', '2026-03-01'],
    ['2026-12-01', '2026-12-2']
  ])('should reject invalid dates (%s to %s)', async (from, to) => {
    await expect(airQualityService.getAirQuality(from, to)).rejects.toThrow(BadRequestException)

    expect(importHistoryRepository.countImportedDaysBetween).not.toHaveBeenCalled()
    expect(dailyAirQualityRepository.findByPeriod).not.toHaveBeenCalled()
  })

  it('should reject a start date after the end date', async () => {
    await expect(airQualityService.getAirQuality('2026-12-02', '2026-12-01')).rejects.toThrow(BadRequestException)

    expect(importHistoryRepository.countImportedDaysBetween).not.toHaveBeenCalled()
    expect(dailyAirQualityRepository.findByPeriod).not.toHaveBeenCalled()
  })

  it('should reject a period with a missing import day', async () => {
    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(1)

    await expect(airQualityService.getAirQuality('2026-12-01', '2026-12-02')).rejects.toThrow(NotFoundException)

    expect(importHistoryRepository.countImportedDaysBetween).toHaveBeenCalledWith('2026-12-01', '2026-12-02')
    expect(dailyAirQualityRepository.findByPeriod).not.toHaveBeenCalled()
  })

  it('should calculate the average PM2.5 correctly', async () => {
    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(1)

    dailyAirQualityRepository.findByPeriod.mockResolvedValue([
      {
        city: 'Sofia',
        date: '2026-12-01',
        pm25Sum: 100,
        sampleCount: 10
      }
    ])

    const result = await airQualityService.getAirQuality('2026-12-01', '2026-12-01')

    expect(result.cleanestCity).toEqual({ city: 'Sofia', pm25: 10 })
  })

  it('should calculate a weighted average across multiple days', async () => {
    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(2)

    dailyAirQualityRepository.findByPeriod.mockResolvedValue([
      {
        city: 'Sofia',
        date: '2026-12-01',
        pm25Sum: 10,
        sampleCount: 1
      },
      {
        city: 'Sofia',
        date: '2026-12-02',
        pm25Sum: 180,
        sampleCount: 9
      }
    ])

    const result = await airQualityService.getAirQuality('2026-12-01', '2026-12-02')

    expect(result.cleanestCity.pm25).toBe(19)
  })

  it('should rank cities by average PM2.5 in ascending order', async () => {
    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(1)

    dailyAirQualityRepository.findByPeriod.mockResolvedValue([
      { city: 'Sofia', pm25Sum: 200, sampleCount: 10 },
      { city: 'Plovdiv', pm25Sum: 300, sampleCount: 10 },
      { city: 'Varna', pm25Sum: 50, sampleCount: 10 },
      { city: 'Burgas', pm25Sum: 150, sampleCount: 10 },
      { city: 'Ruse', pm25Sum: 100, sampleCount: 10 }
    ])

    const result = await airQualityService.getAirQuality('2026-12-01', '2026-12-01')

    expect(result.ranking).toEqual([
      { city: 'Varna', pm25: 5 },
      { city: 'Ruse', pm25: 10 },
      { city: 'Burgas', pm25: 15 },
      { city: 'Sofia', pm25: 20 },
      { city: 'Plovdiv', pm25: 30 }
    ])

    expect(result.cleanestCity).toEqual({ city: 'Varna', pm25: 5 })
  })

  it('should exclude cities with incomplete date coverage from the ranking', async () => {
    // Arrange
    const from = '2026-12-01'
    const to = '2026-12-02'

    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(2)

    dailyAirQualityRepository.findByPeriod.mockResolvedValue([
      {
        city: 'Sofia',
        date: '2026-12-01',
        pm25Sum: 100,
        sampleCount: 10
      },
      {
        city: 'Sofia',
        date: '2026-12-02',
        pm25Sum: 200,
        sampleCount: 10
      },
      {
        city: 'Varna',
        date: '2026-12-01',
        pm25Sum: 10,
        sampleCount: 10
      }
    ])

    // Act
    const result = await airQualityService.getAirQuality(from, to)

    // Assert
    expect(result.cleanestCity).toEqual({ city: 'Sofia', pm25: 15 })
    expect(result.ranking).toContainEqual({ city: 'Varna', pm25: null })
    expect(result.ranking).toHaveLength(5)
  })

  it('should throw NotFoundException when no city has complete date coverage', async () => {
    // Arrange
    const from = '2026-12-01'
    const to = '2026-12-02'

    importHistoryRepository.countImportedDaysBetween.mockResolvedValue(2)

    dailyAirQualityRepository.findByPeriod.mockResolvedValue([
      {
        city: 'Sofia',
        date: '2026-12-01',
        pm25Sum: 100,
        sampleCount: 10
      },
      {
        city: 'Varna',
        date: '2026-12-02',
        pm25Sum: 50,
        sampleCount: 10
      }
    ])

    // Act & Assert
    await expect(airQualityService.getAirQuality(from, to)).rejects.toThrow(NotFoundException)
  })
})
