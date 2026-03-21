-- CreateEnum
CREATE TYPE "ForceConfirmScope" AS ENUM ('GLOBAL', 'SELLER');

-- CreateEnum
CREATE TYPE "ForceConfirmDecision" AS ENUM ('NORMAL', 'FORCE_CONFIRMED');

-- CreateEnum
CREATE TYPE "ForceConfirmRuleType" AS ENUM ('PENDING_ORDERS', 'IN_DELIVERY_ORDERS', 'RETURNED_ORDERS', 'REFUSED_DELIVERIES');

-- CreateEnum
CREATE TYPE "ForceConfirmOperator" AS ENUM ('GTE', 'GT', 'LTE', 'LT', 'EQ');

-- CreateEnum
CREATE TYPE "SellerLiabilityChargeStatus" AS ENUM ('PENDING', 'APPLIED', 'WAIVED');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'FORCE_CONFIRMED';

-- CreateTable
CREATE TABLE "ForceConfirmPolicy" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scope" "ForceConfirmScope" NOT NULL DEFAULT 'GLOBAL',
    "sellerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForceConfirmPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForceConfirmRule" (
    "id" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "ruleType" "ForceConfirmRuleType" NOT NULL,
    "operator" "ForceConfirmOperator" NOT NULL DEFAULT 'GTE',
    "threshold" INTEGER NOT NULL,
    "windowDays" INTEGER,
    "isHardTrigger" BOOLEAN NOT NULL DEFAULT true,
    "weight" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForceConfirmRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderRiskAssessment" (
    "id" TEXT NOT NULL,
    "orderId" INTEGER,
    "customerId" INTEGER NOT NULL,
    "sellerId" TEXT NOT NULL,
    "policyId" TEXT,
    "policyVersion" INTEGER,
    "decision" "ForceConfirmDecision" NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "triggeredRules" JSONB NOT NULL DEFAULT '[]',
    "metricsSnapshot" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderRiskAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerLiabilityCharge" (
    "id" TEXT NOT NULL,
    "orderId" INTEGER NOT NULL,
    "sellerId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "SellerLiabilityChargeStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerLiabilityCharge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ForceConfirmPolicy_isActive_scope_idx" ON "ForceConfirmPolicy"("isActive", "scope");

-- CreateIndex
CREATE INDEX "ForceConfirmPolicy_sellerId_isActive_idx" ON "ForceConfirmPolicy"("sellerId", "isActive");

-- CreateIndex
CREATE INDEX "ForceConfirmRule_policyId_enabled_idx" ON "ForceConfirmRule"("policyId", "enabled");

-- CreateIndex
CREATE INDEX "OrderRiskAssessment_customerId_createdAt_idx" ON "OrderRiskAssessment"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderRiskAssessment_sellerId_createdAt_idx" ON "OrderRiskAssessment"("sellerId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderRiskAssessment_decision_createdAt_idx" ON "OrderRiskAssessment"("decision", "createdAt");

-- CreateIndex
CREATE INDEX "OrderRiskAssessment_orderId_idx" ON "OrderRiskAssessment"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerLiabilityCharge_idempotencyKey_key" ON "SellerLiabilityCharge"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SellerLiabilityCharge_sellerId_status_createdAt_idx" ON "SellerLiabilityCharge"("sellerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "SellerLiabilityCharge_orderId_idx" ON "SellerLiabilityCharge"("orderId");

-- CreateIndex
CREATE INDEX "Order_customerId_status_createdAt_idx" ON "Order"("customerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_sellerId_status_createdAt_idx" ON "Order"("sellerId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "ForceConfirmPolicy" ADD CONSTRAINT "ForceConfirmPolicy_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForceConfirmPolicy" ADD CONSTRAINT "ForceConfirmPolicy_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForceConfirmRule" ADD CONSTRAINT "ForceConfirmRule_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "ForceConfirmPolicy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderRiskAssessment" ADD CONSTRAINT "OrderRiskAssessment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderRiskAssessment" ADD CONSTRAINT "OrderRiskAssessment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderRiskAssessment" ADD CONSTRAINT "OrderRiskAssessment_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderRiskAssessment" ADD CONSTRAINT "OrderRiskAssessment_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "ForceConfirmPolicy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerLiabilityCharge" ADD CONSTRAINT "SellerLiabilityCharge_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerLiabilityCharge" ADD CONSTRAINT "SellerLiabilityCharge_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
