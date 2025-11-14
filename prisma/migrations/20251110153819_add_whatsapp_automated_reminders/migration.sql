-- CreateEnum
CREATE TYPE "AutomatedReminderType" AS ENUM ('WHATSAPP_STOCK');

-- CreateEnum
CREATE TYPE "AutomatedReminderProvider" AS ENUM ('META', 'TWILIO');

-- CreateEnum
CREATE TYPE "AutomatedReminderRunStatus" AS ENUM ('SUCCESS', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "AutomatedReminder" (
    "id" TEXT NOT NULL,
    "type" "AutomatedReminderType" NOT NULL DEFAULT 'WHATSAPP_STOCK',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sendTimeUtc" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Casablanca',
    "skipWeekends" BOOLEAN NOT NULL DEFAULT false,
    "introText" TEXT,
    "whatsAppGroupId" TEXT NOT NULL,
    "provider" "AutomatedReminderProvider" NOT NULL DEFAULT 'META',
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomatedReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomatedReminderProduct" (
    "id" SERIAL NOT NULL,
    "reminderId" TEXT NOT NULL,
    "productId" INTEGER NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "customNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomatedReminderProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomatedReminderRun" (
    "id" TEXT NOT NULL,
    "reminderId" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "status" "AutomatedReminderRunStatus" NOT NULL,
    "errorMessage" TEXT,
    "productCount" INTEGER,
    "payloadSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomatedReminderRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AutomatedReminder_type_isEnabled_idx" ON "AutomatedReminder"("type", "isEnabled");

-- CreateIndex
CREATE INDEX "AutomatedReminderProduct_productId_idx" ON "AutomatedReminderProduct"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "AutomatedReminderProduct_reminderId_productId_key" ON "AutomatedReminderProduct"("reminderId", "productId");

-- CreateIndex
CREATE INDEX "AutomatedReminderRun_reminderId_scheduledFor_idx" ON "AutomatedReminderRun"("reminderId", "scheduledFor");

-- CreateIndex
CREATE INDEX "AutomatedReminderRun_status_idx" ON "AutomatedReminderRun"("status");

-- AddForeignKey
ALTER TABLE "AutomatedReminder" ADD CONSTRAINT "AutomatedReminder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomatedReminder" ADD CONSTRAINT "AutomatedReminder_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomatedReminderProduct" ADD CONSTRAINT "AutomatedReminderProduct_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "AutomatedReminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomatedReminderProduct" ADD CONSTRAINT "AutomatedReminderProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomatedReminderRun" ADD CONSTRAINT "AutomatedReminderRun_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "AutomatedReminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
