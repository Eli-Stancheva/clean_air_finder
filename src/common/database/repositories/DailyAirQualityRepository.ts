import { Between, DataSource, EntityManager, Repository } from 'typeorm'
import { DailyAirQualityEntity } from '../entities'
import { Injectable } from '@nestjs/common'


@Injectable()
export class DailyAirQualityRepository extends Repository<DailyAirQualityEntity> {
    constructor(dataSource: DataSource) {
        super(DailyAirQualityEntity, dataSource.createEntityManager())
    }

    async findByPeriod(from: string, to: string): Promise<DailyAirQualityEntity[]> {
        return this.find({
            where: {
                date: Between(from, to)
            }
        })
    }

    async updateDailyAggregations(
        dailyAggregations: Partial<DailyAirQualityEntity>[],
        manager?: EntityManager
    ): Promise<void> {
        const repository = manager
            ? manager.getRepository(DailyAirQualityEntity)
            : this

        await repository.upsert(dailyAggregations, ['city', 'date'])
    }
}