-- Rename order status enum value
ALTER TYPE "OrderStatus" RENAME VALUE 'PENDING' TO 'NOT_CONFIRMED';

-- Align default with renamed status
ALTER TABLE "Order" ALTER COLUMN "status" SET DEFAULT 'NOT_CONFIRMED';
