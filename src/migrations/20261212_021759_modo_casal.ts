import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_privacidade_financeiro" AS ENUM('tudo', 'valor');
  CREATE TYPE "public"."enum_tenants_financeiro_perfil" AS ENUM('empresa', 'casal');
  ALTER TABLE "users_tenants" ALTER COLUMN "tenant_id" DROP NOT NULL;
  ALTER TABLE "users" ADD COLUMN "nome" varchar;
  ALTER TABLE "users" ADD COLUMN "privacidade_financeiro" "enum_users_privacidade_financeiro" DEFAULT 'tudo';
  ALTER TABLE "tenants" ADD COLUMN "financeiro_perfil" "enum_tenants_financeiro_perfil" DEFAULT 'empresa';
  ALTER TABLE "convites" ADD COLUMN "loja_id" integer;
  ALTER TABLE "lancamentos_financeiros" ADD COLUMN "dono_id" integer;
  ALTER TABLE "lancamentos_financeiros" ADD COLUMN "pago_por_id" integer;
  ALTER TABLE "lancamentos_financeiros" ADD COLUMN "lancado_por_id" integer;
  ALTER TABLE "convites" ADD CONSTRAINT "convites_loja_id_tenants_id_fk" FOREIGN KEY ("loja_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_dono_id_users_id_fk" FOREIGN KEY ("dono_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_pago_por_id_users_id_fk" FOREIGN KEY ("pago_por_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_lancado_por_id_users_id_fk" FOREIGN KEY ("lancado_por_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "convites_loja_idx" ON "convites" USING btree ("loja_id");
  CREATE INDEX "lancamentos_financeiros_dono_idx" ON "lancamentos_financeiros" USING btree ("dono_id");
  CREATE INDEX "lancamentos_financeiros_pago_por_idx" ON "lancamentos_financeiros" USING btree ("pago_por_id");
  CREATE INDEX "lancamentos_financeiros_lancado_por_idx" ON "lancamentos_financeiros" USING btree ("lancado_por_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "convites" DROP CONSTRAINT "convites_loja_id_tenants_id_fk";
  
  ALTER TABLE "lancamentos_financeiros" DROP CONSTRAINT "lancamentos_financeiros_dono_id_users_id_fk";
  
  ALTER TABLE "lancamentos_financeiros" DROP CONSTRAINT "lancamentos_financeiros_pago_por_id_users_id_fk";
  
  ALTER TABLE "lancamentos_financeiros" DROP CONSTRAINT "lancamentos_financeiros_lancado_por_id_users_id_fk";
  
  DROP INDEX "convites_loja_idx";
  DROP INDEX "lancamentos_financeiros_dono_idx";
  DROP INDEX "lancamentos_financeiros_pago_por_idx";
  DROP INDEX "lancamentos_financeiros_lancado_por_idx";
  ALTER TABLE "users_tenants" ALTER COLUMN "tenant_id" SET NOT NULL;
  ALTER TABLE "users" DROP COLUMN "nome";
  ALTER TABLE "users" DROP COLUMN "privacidade_financeiro";
  ALTER TABLE "tenants" DROP COLUMN "financeiro_perfil";
  ALTER TABLE "convites" DROP COLUMN "loja_id";
  ALTER TABLE "lancamentos_financeiros" DROP COLUMN "dono_id";
  ALTER TABLE "lancamentos_financeiros" DROP COLUMN "pago_por_id";
  ALTER TABLE "lancamentos_financeiros" DROP COLUMN "lancado_por_id";
  DROP TYPE "public"."enum_users_privacidade_financeiro";
  DROP TYPE "public"."enum_tenants_financeiro_perfil";`)
}
