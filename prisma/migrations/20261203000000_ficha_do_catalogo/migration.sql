-- Ficha de compatibilidade das ideias do catálogo (usada pelo seletor do diagnóstico).
ALTER TABLE "ideias_negocio" ADD COLUMN "ficha" JSONB;
ALTER TABLE "ideias_negocio" ADD COLUMN "fichaRevisadaEm" TIMESTAMP(3);
