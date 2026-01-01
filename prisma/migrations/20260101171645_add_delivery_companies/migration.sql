-- AlterTable
ALTER TABLE "DeliveryFee" ADD COLUMN     "cityId" INTEGER,
ADD COLUMN     "companyId" INTEGER;

-- CreateTable
CREATE TABLE "DeliveryCompany" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "logo" TEXT,
    "website" TEXT,
    "apiBaseUrl" TEXT,
    "apiKeyEncrypted" TEXT,
    "apiSecretEncrypted" TEXT,
    "apiVersion" TEXT,
    "webhookSecret" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryCompanyCity" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "externalRef" TEXT,
    "region" TEXT,
    "defaultFee" DOUBLE PRECISION NOT NULL,
    "defaultReturnFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryCompanyCity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WarehouseDeliveryCompany" (
    "id" SERIAL NOT NULL,
    "warehouseId" INTEGER NOT NULL,
    "companyId" INTEGER NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WarehouseDeliveryCompany_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryCompany_name_key" ON "DeliveryCompany"("name");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryCompany_code_key" ON "DeliveryCompany"("code");

-- CreateIndex
CREATE INDEX "DeliveryCompanyCity_companyId_isActive_idx" ON "DeliveryCompanyCity"("companyId", "isActive");

-- CreateIndex
CREATE INDEX "DeliveryCompanyCity_name_idx" ON "DeliveryCompanyCity"("name");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryCompanyCity_companyId_name_key" ON "DeliveryCompanyCity"("companyId", "name");

-- CreateIndex
CREATE INDEX "WarehouseDeliveryCompany_warehouseId_isPrimary_idx" ON "WarehouseDeliveryCompany"("warehouseId", "isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "WarehouseDeliveryCompany_warehouseId_companyId_key" ON "WarehouseDeliveryCompany"("warehouseId", "companyId");

-- CreateIndex
CREATE INDEX "DeliveryFee_companyId_cityId_idx" ON "DeliveryFee"("companyId", "cityId");

-- AddForeignKey
ALTER TABLE "DeliveryCompanyCity" ADD CONSTRAINT "DeliveryCompanyCity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "DeliveryCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WarehouseDeliveryCompany" ADD CONSTRAINT "WarehouseDeliveryCompany_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WarehouseDeliveryCompany" ADD CONSTRAINT "WarehouseDeliveryCompany_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "DeliveryCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryFee" ADD CONSTRAINT "DeliveryFee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "DeliveryCompany"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryFee" ADD CONSTRAINT "DeliveryFee_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "DeliveryCompanyCity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
