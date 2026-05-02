import type { SplitOrderGroupForEdit } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/types"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { SellerOrderCreation } from "./seller-order-creation"

interface SellerSplitOrderEditProps {
  locale: LocaleType
  groupData: SplitOrderGroupForEdit
  dictionary?: SellerDashboardDictionary["orders"]["create"]
  editDictionary?: SellerDashboardDictionary["orders"]["edit"]
}

export function SellerSplitOrderEdit({
  locale,
  groupData,
  dictionary,
  editDictionary,
}: SellerSplitOrderEditProps) {
  return (
    <SellerOrderCreation
      locale={locale}
      dictionary={dictionary}
      editDictionary={editDictionary}
      splitOrderEdit={{
        splitGroupId: groupData.splitGroupId,
        sellerId: groupData.sellerId,
        sourceOrderId: groupData.sourceOrderId,
        sourceOrderNumber: groupData.sourceOrderNumber,
        orderCount: groupData.orderCount,
        originalWarehouseIds: groupData.originalWarehouseIds,
        stockCredits: groupData.stockCredits,
        paymentMethod: groupData.paymentMethod,
        paymentStatus: groupData.paymentStatus,
        initialStatus: groupData.initialStatus,
        initialCustomerInfo: {
          id: groupData.customer.id,
          name: groupData.customer.name || "",
          phone: groupData.customer.phone,
          address: groupData.address,
          city: groupData.destinationCityName || "",
          cityId: groupData.destinationCityId ?? undefined,
        },
        initialRouteContext: groupData.destinationCityId
          ? {
              city: groupData.destinationCityName || "",
              cityId: groupData.destinationCityId,
            }
          : null,
        initialCartItems: groupData.combinedItems.map((item) => ({
          id: `${item.variantAssignmentId}-${groupData.splitGroupId}`,
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: 0,
          productName: item.productName,
          variantDetails: item.variantDetails,
          productCode: item.productCode,
          buyPrice: item.sellingPrice,
          sellingPrice: item.sellingPrice,
          customPrice: item.customPrice,
          quantity: item.quantity,
          availableStock: item.availableStock,
          imageUrl: item.imageUrl,
          addedAt: new Date(),
          addMethod: "MANUAL",
        })),
        initialNotes: groupData.notes || "",
        warnings: groupData.warnings,
        siblingOrders: groupData.orders.map((order) => ({
          id: order.id,
          orderNumber: order.orderNumber,
          warehouseName: order.fulfillmentWarehouse.name,
        })),
      }}
    />
  )
}
