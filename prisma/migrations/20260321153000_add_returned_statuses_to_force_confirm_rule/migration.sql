ALTER TABLE "ForceConfirmRule"
ADD COLUMN "returnedStatuses" "InternalDeliveryStatus"[] DEFAULT ARRAY['RETURNED'::"InternalDeliveryStatus", 'REFUSED'::"InternalDeliveryStatus", 'CANCELLED'::"InternalDeliveryStatus", 'NOT_PAID'::"InternalDeliveryStatus"];

UPDATE "ForceConfirmRule"
SET "returnedStatuses" = ARRAY['RETURNED'::"InternalDeliveryStatus", 'REFUSED'::"InternalDeliveryStatus", 'CANCELLED'::"InternalDeliveryStatus", 'NOT_PAID'::"InternalDeliveryStatus"]
WHERE "ruleType" = 'RETURNED_ORDERS' AND ("returnedStatuses" IS NULL OR cardinality("returnedStatuses") = 0);
