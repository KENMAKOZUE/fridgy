import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UserProfileAndSessions1797030000000 implements MigrationInterface {
  name = 'UserProfileAndSessions1797030000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      ADD "avatar_path" varchar(255),
      ADD "token_version" integer NOT NULL DEFAULT 0,
      ADD "password_change_session_id" uuid`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      DROP COLUMN "password_change_session_id",
      DROP COLUMN "token_version",
      DROP COLUMN "avatar_path"`);
  }
}
