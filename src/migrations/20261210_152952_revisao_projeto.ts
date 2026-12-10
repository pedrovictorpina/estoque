import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { criarPlanosSugeridos } from '../planos/servidor'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // A leitura dos planos deixou de criá-los: bancos novos ganham os sugeridos aqui.
  await criarPlanosSugeridos(payload, req)
  // Antes de apagar o campo legado, quem ainda só tem o plano antigo passa a apontar para o plano novo de mesmo nome.
  await db.execute(sql`
  UPDATE "tenants" AS t SET "financeiro_plano_contratado_id" = p."id"
  FROM "planos" AS p
  WHERE t."financeiro_plano_contratado_id" IS NULL
    AND t."financeiro_plano" IN ('essencial', 'profissional')
    AND p."modulo" = 'financeiro'
    AND lower(p."nome") = t."financeiro_plano"::text;`)
  await db.execute(sql`
   ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_url" varchar;
  ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_width" numeric;
  ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_height" numeric;
  ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_mime_type" varchar;
  ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_filesize" numeric;
  ALTER TABLE "fotos_produtos" ADD COLUMN "sizes_card_filename" varchar;
  CREATE INDEX "fotos_produtos_sizes_card_sizes_card_filename_idx" ON "fotos_produtos" USING btree ("sizes_card_filename");`)
  // A coluna "financeiro_plano" fica: a versão ainda no ar a lê enquanto esta migra no build. Apague-a na próxima entrega.
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "fotos_produtos_sizes_card_sizes_card_filename_idx";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_url";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_width";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_height";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_mime_type";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_filesize";
  ALTER TABLE "fotos_produtos" DROP COLUMN "sizes_card_filename";`)
}
