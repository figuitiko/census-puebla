-- The combined "Comité o mesa directiva" source is gone (split into COMITE_ADMINISTRACION / MESA_DIRECTIVA).
-- Existing cedulas that held it are set to COMITE_ADMINISTRACION; the reviewer corrects the right value by hand.
UPDATE "CensusSubmission" SET "source" = 'COMITE_ADMINISTRACION' WHERE "source"::text = 'COMITE_O_MESA_DIRECTIVA';

-- AlterEnum
BEGIN;
CREATE TYPE "InfoSource_new" AS ENUM ('ADMINISTRADOR', 'COMITE_ADMINISTRACION', 'MESA_DIRECTIVA', 'PERSONA_RESIDENTE', 'DOCUMENTO_DISPONIBLE', 'REGISTRO_MUNICIPIO', 'OBSERVACION_DIRECTA', 'OTRA');
ALTER TABLE "CensusSubmission" ALTER COLUMN "source" TYPE "InfoSource_new" USING ("source"::text::"InfoSource_new");
ALTER TYPE "InfoSource" RENAME TO "InfoSource_old";
ALTER TYPE "InfoSource_new" RENAME TO "InfoSource";
DROP TYPE "public"."InfoSource_old";
COMMIT;
