import { Entity, PrimaryGeneratedColumn, Column, Unique } from 'typeorm';

@Entity('daily_air_quality')
@Unique('UQ_city_date', ['city', 'date'])
export class DailyAirQualityEntity {

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'varchar', length: 50 })
    city: string;

    @Column({ type: 'date' })
    date: string;

    @Column({ name: 'pm25_sum', type: 'double precision' })
    pm25Sum: number;

    @Column({ name: 'sample_count', type: 'integer' })
    sampleCount: number;
}