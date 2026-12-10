import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "fotos_produtos" ADD COLUMN "prefix" varchar DEFAULT '';
  ALTER TABLE "fotos_produtos" ADD COLUMN "_objectkey" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "fotos_produtos" DROP COLUMN "prefix";
  ALTER TABLE "fotos_produtos" DROP COLUMN "_objectkey";`)
}
