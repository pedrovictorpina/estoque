import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'dev');
  CREATE TYPE "public"."enum_tenants_fonte_da_loja" AS ENUM('classica', 'moderna', 'editorial', 'acolhedora', 'contemporanea');
  CREATE TYPE "public"."enum_tenants_tema" AS ENUM('claro', 'escuro', 'automatico');
  CREATE TYPE "public"."enum_tenants_cobranca_estoque_tipo_de_valor" AS ENUM('plano', 'personalizado', 'desconto', 'cortesia');
  CREATE TYPE "public"."enum_tenants_financeiro_plano" AS ENUM('essencial', 'profissional', 'personalizado');
  CREATE TYPE "public"."enum_tenants_financeiro_tipo_de_valor" AS ENUM('plano', 'personalizado', 'desconto', 'cortesia');
  CREATE TYPE "public"."enum_movimentacoes_estoque_tipo" AS ENUM('inicial', 'entrada', 'saida', 'ajuste');
  CREATE TYPE "public"."enum_lancamentos_financeiros_tipo" AS ENUM('receber', 'pagar');
  CREATE TYPE "public"."enum_planos_modulo" AS ENUM('estoque', 'financeiro');
  CREATE TABLE "users_acessos_lembrados" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hash" varchar NOT NULL,
  	"expira_em" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users_tenants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tenant_id" integer NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"acesso_limitado" boolean DEFAULT false,
  	"acesso_ate" varchar,
  	"acesso_suspenso" boolean DEFAULT false,
  	"trocar_senha" boolean DEFAULT false,
  	"email_solicitado" varchar,
  	"role" "enum_users_role" DEFAULT 'admin' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "tenants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"descricao" varchar,
  	"logo_id" integer,
  	"logo_url" varchar,
  	"cor" varchar DEFAULT '#155e53' NOT NULL,
  	"cor_secundaria" varchar,
  	"imagem_de_fundo_id" integer,
  	"fonte_da_loja" "enum_tenants_fonte_da_loja" DEFAULT 'classica',
  	"tema" "enum_tenants_tema" DEFAULT 'automatico' NOT NULL,
  	"slug" varchar NOT NULL,
  	"vitrine_ativa" boolean DEFAULT false,
  	"usa_loja" boolean DEFAULT true,
  	"cobranca_estoque_plano_contratado_id" integer,
  	"cobranca_estoque_tipo_de_valor" "enum_tenants_cobranca_estoque_tipo_de_valor",
  	"cobranca_estoque_desconto_percentual" numeric,
  	"cobranca_estoque_mensalidade_centavos" numeric,
  	"financeiro_ativo" boolean DEFAULT false,
  	"financeiro_ate" varchar,
  	"financeiro_plano" "enum_tenants_financeiro_plano",
  	"financeiro_plano_contratado_id" integer,
  	"financeiro_tipo_de_valor" "enum_tenants_financeiro_tipo_de_valor",
  	"financeiro_desconto_percentual" numeric,
  	"financeiro_mensalidade_centavos" numeric,
  	"financeiro_ativado_em" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"nome" varchar NOT NULL,
  	"sku" varchar,
  	"descricao" varchar,
  	"categoria_id" integer,
  	"preco_centavos" numeric NOT NULL,
  	"estoque" numeric DEFAULT 0 NOT NULL,
  	"publicado" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"fotos_produtos_id" integer
  );
  
  CREATE TABLE "categorias" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"nome" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fotos_produtos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"alt" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "convites" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"redeemed_at" timestamp(3) with time zone,
  	"revoked_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "historico_acessos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"usuario_id" numeric NOT NULL,
  	"operador" varchar NOT NULL,
  	"anterior" jsonb NOT NULL,
  	"novo" jsonb NOT NULL,
  	"motivo" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "movimentacoes_estoque" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer NOT NULL,
  	"produto_id" numeric NOT NULL,
  	"produto_nome" varchar NOT NULL,
  	"sku" varchar,
  	"tipo" "enum_movimentacoes_estoque_tipo" NOT NULL,
  	"quantidade" numeric NOT NULL,
  	"saldo_anterior" numeric NOT NULL,
  	"saldo_novo" numeric NOT NULL,
  	"ocorrido_em" timestamp(3) with time zone NOT NULL,
  	"operador" varchar NOT NULL,
  	"motivo" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "lancamentos_financeiros" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"tipo" "enum_lancamentos_financeiros_tipo" DEFAULT 'receber' NOT NULL,
  	"descricao" varchar NOT NULL,
  	"valor_centavos" numeric NOT NULL,
  	"vencimento" timestamp(3) with time zone NOT NULL,
  	"pago_em" timestamp(3) with time zone,
  	"observacao" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "planos_recursos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"texto" varchar NOT NULL
  );
  
  CREATE TABLE "planos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"modulo" "enum_planos_modulo" NOT NULL,
  	"nome" varchar NOT NULL,
  	"preco_centavos" numeric NOT NULL,
  	"descricao" varchar,
  	"ordem" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"tenants_id" integer,
  	"products_id" integer,
  	"categorias_id" integer,
  	"fotos_produtos_id" integer,
  	"convites_id" integer,
  	"historico_acessos_id" integer,
  	"movimentacoes_estoque_id" integer,
  	"lancamentos_financeiros_id" integer,
  	"planos_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "users_acessos_lembrados" ADD CONSTRAINT "users_acessos_lembrados_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_tenants" ADD CONSTRAINT "users_tenants_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_tenants" ADD CONSTRAINT "users_tenants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tenants" ADD CONSTRAINT "tenants_logo_id_fotos_produtos_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."fotos_produtos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tenants" ADD CONSTRAINT "tenants_imagem_de_fundo_id_fotos_produtos_id_fk" FOREIGN KEY ("imagem_de_fundo_id") REFERENCES "public"."fotos_produtos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tenants" ADD CONSTRAINT "tenants_cobranca_estoque_plano_contratado_id_planos_id_fk" FOREIGN KEY ("cobranca_estoque_plano_contratado_id") REFERENCES "public"."planos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tenants" ADD CONSTRAINT "tenants_financeiro_plano_contratado_id_planos_id_fk" FOREIGN KEY ("financeiro_plano_contratado_id") REFERENCES "public"."planos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_fotos_produtos_fk" FOREIGN KEY ("fotos_produtos_id") REFERENCES "public"."fotos_produtos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categorias" ADD CONSTRAINT "categorias_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fotos_produtos" ADD CONSTRAINT "fotos_produtos_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "planos_recursos" ADD CONSTRAINT "planos_recursos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."planos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tenants_fk" FOREIGN KEY ("tenants_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categorias_fk" FOREIGN KEY ("categorias_id") REFERENCES "public"."categorias"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fotos_produtos_fk" FOREIGN KEY ("fotos_produtos_id") REFERENCES "public"."fotos_produtos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_convites_fk" FOREIGN KEY ("convites_id") REFERENCES "public"."convites"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_historico_acessos_fk" FOREIGN KEY ("historico_acessos_id") REFERENCES "public"."historico_acessos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_movimentacoes_estoque_fk" FOREIGN KEY ("movimentacoes_estoque_id") REFERENCES "public"."movimentacoes_estoque"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lancamentos_financeiros_fk" FOREIGN KEY ("lancamentos_financeiros_id") REFERENCES "public"."lancamentos_financeiros"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_planos_fk" FOREIGN KEY ("planos_id") REFERENCES "public"."planos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_acessos_lembrados_order_idx" ON "users_acessos_lembrados" USING btree ("_order");
  CREATE INDEX "users_acessos_lembrados_parent_id_idx" ON "users_acessos_lembrados" USING btree ("_parent_id");
  CREATE INDEX "users_tenants_order_idx" ON "users_tenants" USING btree ("_order");
  CREATE INDEX "users_tenants_parent_id_idx" ON "users_tenants" USING btree ("_parent_id");
  CREATE INDEX "users_tenants_tenant_idx" ON "users_tenants" USING btree ("tenant_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_acesso_ate_idx" ON "users" USING btree ("acesso_ate");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "tenants_logo_idx" ON "tenants" USING btree ("logo_id");
  CREATE INDEX "tenants_imagem_de_fundo_idx" ON "tenants" USING btree ("imagem_de_fundo_id");
  CREATE UNIQUE INDEX "tenants_slug_idx" ON "tenants" USING btree ("slug");
  CREATE INDEX "tenants_cobranca_estoque_cobranca_estoque_plano_contrata_idx" ON "tenants" USING btree ("cobranca_estoque_plano_contratado_id");
  CREATE INDEX "tenants_financeiro_financeiro_plano_contratado_idx" ON "tenants" USING btree ("financeiro_plano_contratado_id");
  CREATE INDEX "tenants_updated_at_idx" ON "tenants" USING btree ("updated_at");
  CREATE INDEX "tenants_created_at_idx" ON "tenants" USING btree ("created_at");
  CREATE INDEX "products_tenant_idx" ON "products" USING btree ("tenant_id");
  CREATE INDEX "products_categoria_idx" ON "products" USING btree ("categoria_id");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE UNIQUE INDEX "tenant_sku_idx" ON "products" USING btree ("tenant_id","sku");
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_fotos_produtos_id_idx" ON "products_rels" USING btree ("fotos_produtos_id");
  CREATE INDEX "categorias_tenant_idx" ON "categorias" USING btree ("tenant_id");
  CREATE INDEX "categorias_updated_at_idx" ON "categorias" USING btree ("updated_at");
  CREATE INDEX "categorias_created_at_idx" ON "categorias" USING btree ("created_at");
  CREATE INDEX "fotos_produtos_tenant_idx" ON "fotos_produtos" USING btree ("tenant_id");
  CREATE INDEX "fotos_produtos_updated_at_idx" ON "fotos_produtos" USING btree ("updated_at");
  CREATE INDEX "fotos_produtos_created_at_idx" ON "fotos_produtos" USING btree ("created_at");
  CREATE UNIQUE INDEX "fotos_produtos_filename_idx" ON "fotos_produtos" USING btree ("filename");
  CREATE UNIQUE INDEX "convites_token_hash_idx" ON "convites" USING btree ("token_hash");
  CREATE INDEX "convites_updated_at_idx" ON "convites" USING btree ("updated_at");
  CREATE INDEX "convites_created_at_idx" ON "convites" USING btree ("created_at");
  CREATE INDEX "historico_acessos_usuario_id_idx" ON "historico_acessos" USING btree ("usuario_id");
  CREATE INDEX "historico_acessos_updated_at_idx" ON "historico_acessos" USING btree ("updated_at");
  CREATE INDEX "historico_acessos_created_at_idx" ON "historico_acessos" USING btree ("created_at");
  CREATE INDEX "movimentacoes_estoque_tenant_idx" ON "movimentacoes_estoque" USING btree ("tenant_id");
  CREATE INDEX "movimentacoes_estoque_updated_at_idx" ON "movimentacoes_estoque" USING btree ("updated_at");
  CREATE INDEX "movimentacoes_estoque_created_at_idx" ON "movimentacoes_estoque" USING btree ("created_at");
  CREATE INDEX "tenant_ocorridoEm_idx" ON "movimentacoes_estoque" USING btree ("tenant_id","ocorrido_em");
  CREATE INDEX "produtoId_tenant_tipo_idx" ON "movimentacoes_estoque" USING btree ("produto_id","tenant_id","tipo");
  CREATE INDEX "lancamentos_financeiros_tenant_idx" ON "lancamentos_financeiros" USING btree ("tenant_id");
  CREATE INDEX "lancamentos_financeiros_vencimento_idx" ON "lancamentos_financeiros" USING btree ("vencimento");
  CREATE INDEX "lancamentos_financeiros_updated_at_idx" ON "lancamentos_financeiros" USING btree ("updated_at");
  CREATE INDEX "lancamentos_financeiros_created_at_idx" ON "lancamentos_financeiros" USING btree ("created_at");
  CREATE INDEX "tenant_vencimento_idx" ON "lancamentos_financeiros" USING btree ("tenant_id","vencimento");
  CREATE INDEX "planos_recursos_order_idx" ON "planos_recursos" USING btree ("_order");
  CREATE INDEX "planos_recursos_parent_id_idx" ON "planos_recursos" USING btree ("_parent_id");
  CREATE INDEX "planos_updated_at_idx" ON "planos" USING btree ("updated_at");
  CREATE INDEX "planos_created_at_idx" ON "planos" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_tenants_id_idx" ON "payload_locked_documents_rels" USING btree ("tenants_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_categorias_id_idx" ON "payload_locked_documents_rels" USING btree ("categorias_id");
  CREATE INDEX "payload_locked_documents_rels_fotos_produtos_id_idx" ON "payload_locked_documents_rels" USING btree ("fotos_produtos_id");
  CREATE INDEX "payload_locked_documents_rels_convites_id_idx" ON "payload_locked_documents_rels" USING btree ("convites_id");
  CREATE INDEX "payload_locked_documents_rels_historico_acessos_id_idx" ON "payload_locked_documents_rels" USING btree ("historico_acessos_id");
  CREATE INDEX "payload_locked_documents_rels_movimentacoes_estoque_id_idx" ON "payload_locked_documents_rels" USING btree ("movimentacoes_estoque_id");
  CREATE INDEX "payload_locked_documents_rels_lancamentos_financeiros_id_idx" ON "payload_locked_documents_rels" USING btree ("lancamentos_financeiros_id");
  CREATE INDEX "payload_locked_documents_rels_planos_id_idx" ON "payload_locked_documents_rels" USING btree ("planos_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_acessos_lembrados" CASCADE;
  DROP TABLE "users_tenants" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "tenants" CASCADE;
  DROP TABLE "products" CASCADE;
  DROP TABLE "products_rels" CASCADE;
  DROP TABLE "categorias" CASCADE;
  DROP TABLE "fotos_produtos" CASCADE;
  DROP TABLE "convites" CASCADE;
  DROP TABLE "historico_acessos" CASCADE;
  DROP TABLE "movimentacoes_estoque" CASCADE;
  DROP TABLE "lancamentos_financeiros" CASCADE;
  DROP TABLE "planos_recursos" CASCADE;
  DROP TABLE "planos" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_tenants_fonte_da_loja";
  DROP TYPE "public"."enum_tenants_tema";
  DROP TYPE "public"."enum_tenants_cobranca_estoque_tipo_de_valor";
  DROP TYPE "public"."enum_tenants_financeiro_plano";
  DROP TYPE "public"."enum_tenants_financeiro_tipo_de_valor";
  DROP TYPE "public"."enum_movimentacoes_estoque_tipo";
  DROP TYPE "public"."enum_lancamentos_financeiros_tipo";
  DROP TYPE "public"."enum_planos_modulo";`)
}
