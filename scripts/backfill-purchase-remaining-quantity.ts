import { computePurchaseRemainingQuantity } from "../src/lib/purchase-transfer"
import { db } from "../src/lib/prisma"

async function main() {
  const apply = process.argv.includes("--apply")

  const purchases = await db.purchase.findMany({
    where: {
      status: "CONFIRMED",
    },
    select: {
      id: true,
      batchId: true,
      quantity: true,
      remainingQuantity: true,
      stockMovements: {
        where: {
          type: "TRANSFER",
        },
        select: {
          quantity: true,
        },
      },
    },
    orderBy: {
      id: "asc",
    },
  })

  const updates = purchases
    .map((purchase) => {
      const nextRemainingQuantity = computePurchaseRemainingQuantity(
        purchase.quantity,
        purchase.stockMovements.map((movement) => movement.quantity)
      )

      if (purchase.remainingQuantity === nextRemainingQuantity) {
        return null
      }

      return {
        id: purchase.id,
        batchId: purchase.batchId,
        previousRemainingQuantity: purchase.remainingQuantity,
        nextRemainingQuantity,
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

  console.log(
    JSON.stringify(
      {
        mode: apply ? "apply" : "dry-run",
        scanned: purchases.length,
        updates: updates.length,
        sample: updates.slice(0, 20),
      },
      null,
      2
    )
  )

  if (!apply || updates.length === 0) {
    return
  }

  for (const update of updates) {
    await db.purchase.update({
      where: {
        id: update.id,
      },
      data: {
        remainingQuantity: update.nextRemainingQuantity,
      },
    })
  }

  console.log(`Applied ${updates.length} purchase remainingQuantity updates.`)
}

main()
  .catch((error) => {
    console.error("Failed to backfill purchase remaining quantities:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
