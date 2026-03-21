ALTER TABLE "SellerLiabilityCharge"
ADD COLUMN "withdrawalId" TEXT,
ADD COLUMN "appliedAt" TIMESTAMP(3);

CREATE INDEX "SellerLiabilityCharge_withdrawalId_idx"
ON "SellerLiabilityCharge"("withdrawalId");

ALTER TABLE "SellerLiabilityCharge"
ADD CONSTRAINT "SellerLiabilityCharge_withdrawalId_fkey"
FOREIGN KEY ("withdrawalId") REFERENCES "SellerWithdrawal"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
