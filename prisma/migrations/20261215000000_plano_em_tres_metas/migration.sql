-- Plano em tres metas: cada acao sabe a meta e o caminho, guarda os campos de registro e o que a pessoa escreveu.
ALTER TABLE "plan_acoes" ADD COLUMN "meta" INTEGER, ADD COLUMN "caminho" TEXT, ADD COLUMN "campos" JSONB, ADD COLUMN "registros" JSONB;
ALTER TABLE "plans" ADD COLUMN "trilha" JSONB;
