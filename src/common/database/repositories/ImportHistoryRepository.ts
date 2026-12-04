import { Between, DataSource, EntityManager, Repository } from 'typeorm'
import { ImportStatus } from '../../models'
import { ImportHistoryEntity } from '../entities'
import { Injectable } from '@nestjs/common'

@Injectable()
export class ImportHistoryRepository extends Repository<ImportHistoryEntity> {
    constructor(dataSource: DataSource) {
        super(ImportHistoryEntity, dataSource.createEntityManager())
    }

    async countImportedDaysBetween(from: string, to: string): Promise<number> {
        return this.count({
            where: {
                date: Between(from, to),
                status: ImportStatus.success
            }
        })
    }

    async isDateImported(date: string): Promise<boolean> {
        const history = await this.findOneBy({
            date,
            status: ImportStatus.success
        })

        return history !== null
    }

    async updateImportStatus(date: string, status: ImportStatus, errorMessage?: string, manager?: EntityManager): Promise<void> {
        const repository = manager
            ? manager.getRepository(ImportHistoryEntity)
            : this

        await repository.upsert({
            date,
            status,
            importedAt: status === ImportStatus.success ? new Date() : null,
            errorMessage: errorMessage ?? null
        }, ['date'])
    }

    async findByStatusAndDateBetween(from: string, to: string, status: ImportStatus): Promise<ImportHistoryEntity[]> {
        return this.find({
            select: {
                date: true
            },
            where: {
                status,
                date: Between(from, to)
            }
        })
    }
}