import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDailyAirQuality1796112401282 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
                CREATE TABLE daily_air_quality (
                id SERIAL PRIMARY KEY,
                city VARCHAR(50) NOT NULL,
                date DATE NOT NULL,
                pm25_sum DOUBLE PRECISION NOT NULL,
                sample_count INTEGER NOT NULL,
                CONSTRAINT "UQ_city_date" UNIQUE (city, date)
            );
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE daily_air_quality;
        `);
    }
}
