import { updateOrderDeliveryCitySchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations"
import { describe, expect, it } from "vitest"

describe("updateOrderDeliveryCitySchema", () => {
  it("accepts canonical destination city id payload", () => {
    const parsed = updateOrderDeliveryCitySchema.parse({
      orderId: 10,
      destinationCityId: 77,
    })

    expect(parsed.destinationCityId).toBe(77)
  })

  it("rejects legacy deliveryFeeId payload", () => {
    const parsed = updateOrderDeliveryCitySchema.safeParse({
      orderId: 10,
      deliveryFeeId: 201,
    })

    expect(parsed.success).toBe(false)
  })

  it("rejects payload without destination city id", () => {
    const parsed = updateOrderDeliveryCitySchema.safeParse({
      orderId: 10,
    })

    expect(parsed.success).toBe(false)
  })
})
