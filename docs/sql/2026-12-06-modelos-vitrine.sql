-- Atualização para um banco Estoque já inicializado pelo Payload.
-- Não aplicar em banco vazio; o schema base é pré-requisito.
BEGIN;

DO $$
BEGIN
  IF to_regtype('public.enum_tenants_modelo_vitrine') IS NULL THEN
    CREATE TYPE public.enum_tenants_modelo_vitrine AS ENUM
      ('ios27', 'atelier', 'botanica', 'oceano', 'aurora', 'cafe', 'galeria', 'joia', 'citrus', 'urbano');
  END IF;
  IF to_regtype('public.enum_tenants_estilo_vitrine') IS NULL THEN
    CREATE TYPE public.enum_tenants_estilo_vitrine AS ENUM ('editorial', 'grade', 'lista');
  END IF;
END $$;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS modelo_vitrine public.enum_tenants_modelo_vitrine DEFAULT 'ios27',
  ADD COLUMN IF NOT EXISTS usar_marca_na_vitrine boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS estilo_vitrine public.enum_tenants_estilo_vitrine DEFAULT 'editorial',
  ADD COLUMN IF NOT EXISTS chamada_vitrine varchar;

COMMIT;
