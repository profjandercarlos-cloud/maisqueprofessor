-- Rodadas de negócios com vagas (catálogo e criação livre), dispensa com motivo e mensagem à administração.
CREATE TYPE "tipo_de_rodada" AS ENUM ('CATALOGO', 'LIVRE');

ALTER TABLE "generation_rounds"
  ADD COLUMN "tipo" "tipo_de_rodada" NOT NULL DEFAULT 'LIVRE',
  ADD COLUMN "vagas" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN "motivosDaRodada" JSONB;

ALTER TABLE "possibilities"
  ADD COLUMN "motivoDispensa" TEXT,
  ADD COLUMN "dispensadaEm" TIMESTAMP(3),
  ADD COLUMN "reabertaEm" TIMESTAMP(3),
  ADD COLUMN "ordemNaRodada" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "mensagens_admin" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "diagnosticId" TEXT,
  "texto" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mensagens_admin_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "mensagens_admin"
  ADD CONSTRAINT "mensagens_admin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
