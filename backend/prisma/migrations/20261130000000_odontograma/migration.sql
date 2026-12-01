-- CreateEnum
CREATE TYPE "ToothSurface" AS ENUM ('VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'OCLUSAL');

-- CreateEnum
CREATE TYPE "DentalFinding" AS ENUM ('CARIES', 'OBTURACION', 'SELLANTE', 'FRACTURA', 'CORONA', 'ENDODONCIA', 'IMPLANTE', 'AUSENTE', 'EXTRACCION_INDICADA');

-- CreateTable
CREATE TABLE "Odontogram" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Odontogram_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdontogramFinding" (
    "id" TEXT NOT NULL,
    "odontogramId" TEXT NOT NULL,
    "pieza" INTEGER NOT NULL,
    "superficie" "ToothSurface",
    "tipo" "DentalFinding" NOT NULL,

    CONSTRAINT "OdontogramFinding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Odontogram_appointmentId_key" ON "Odontogram"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "OdontogramFinding_odontogramId_pieza_superficie_tipo_key" ON "OdontogramFinding"("odontogramId", "pieza", "superficie", "tipo");

-- AddForeignKey
ALTER TABLE "Odontogram" ADD CONSTRAINT "Odontogram_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramFinding" ADD CONSTRAINT "OdontogramFinding_odontogramId_fkey" FOREIGN KEY ("odontogramId") REFERENCES "Odontogram"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- ---------------------------------------------------------------------------
-- SQL manual (no modelable en schema.prisma). La aplicación valida lo mismo con mensajes en
-- español (odontogram-rules.ts); esto es la última línea de defensa si la aplicación falla.
-- ---------------------------------------------------------------------------

-- Pieza en notación FDI de la dentición permanente: cuadrante 1-4 y pieza 1-8 (11-18 ... 41-48).
ALTER TABLE "OdontogramFinding"
  ADD CONSTRAINT "odontogram_pieza_fdi" CHECK ("pieza" / 10 BETWEEN 1 AND 4 AND "pieza" % 10 BETWEEN 1 AND 8);

-- Caries, obturación y sellante se marcan en una superficie; el resto, en la pieza completa.
ALTER TABLE "OdontogramFinding"
  ADD CONSTRAINT "odontogram_superficie_segun_tipo"
    CHECK (("tipo" IN ('CARIES', 'OBTURACION', 'SELLANTE')) = ("superficie" IS NOT NULL));

-- Un hallazgo de pieza completa (sin superficie) tampoco se repite: el índice único de arriba
-- trata los NULL como distintos.
CREATE UNIQUE INDEX "odontogram_hallazgo_de_pieza_unico"
  ON "OdontogramFinding"("odontogramId", "pieza", "tipo") WHERE "superficie" IS NULL;
