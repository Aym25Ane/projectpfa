import { editOrderSchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/validations"
import { describe, expect, it } from "vitest"

describe("editOrderSchema routing fields", () => {
  const basePayload = {
    id: 1,
    customerInfo: {
      name: "Test Customer",
      phone: "0612345678",
      address: "Rabat center",
      city: "Rabat",
      notes: "",
    },
    existingItems: [],
    newItems: [],
    removedItemIds: [],
    paymentMethod: "CASH_ON_DELIVERY" as const,
    status: "NOT_CONFIRMED" as const,
    paymentStatus: "UNPAID" as const,
    notes: "",
  }

  it("accepts canonical routing fields without requiring deliveryFeeId", () => {
    const parsed = editOrderSchema.parse({
      ...basePayload,
      destinationCityId: 77,
      pricingPolicyId: 9001,
      pricingSource: "CITY_POLICY",
    })

    expect(parsed.destinationCityId).toBe(77)
    expect(parsed.pricingSource).toBe("CITY_POLICY")
  })

  it("accepts payload with no pricing fields for server-side resolution", () => {
    const parsed = editOrderSchema.parse(basePayload)

    expect(parsed.destinationCityId).toBeUndefined()
    expect(parsed.pricingPolicyId).toBeUndefined()
    expect(parsed.pricingSource).toBeUndefined()
  })
})
