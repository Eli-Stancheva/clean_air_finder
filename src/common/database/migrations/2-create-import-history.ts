import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateImportHistory1796217251417 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
                CREATE TABLE import_history (
                id SERIAL PRIMARY KEY,
                date DATE NOT NULL,
                status VARCHAR(20) NOT NULL,
                imported_at TIMESTAMPTZ,
                error_message TEXT,
                CONSTRAINT "UQ_import_history_date" UNIQUE (date)
            );
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE import_history;
        `)
    }
}
