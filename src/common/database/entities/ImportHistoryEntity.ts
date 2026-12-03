import { ImportStatus } from '../../models'
import { Entity, PrimaryGeneratedColumn, Column, Unique, CreateDateColumn } from 'typeorm'

@Entity('import_history')
@Unique('UQ_import_history_date', ['date'])
export class ImportHistoryEntity {
    @PrimaryGeneratedColumn()
    id: number

    @CreateDateColumn({ type: 'date' })
    date: string

    @Column({ type: 'varchar', length: 20 })
    status: ImportStatus

    @Column({ name: 'imported_at', type: 'timestamptz', nullable: true })
    importedAt: Date

    @Column({ name: 'error_message', type: 'text', nullable: true })
    errorMessage: string
}