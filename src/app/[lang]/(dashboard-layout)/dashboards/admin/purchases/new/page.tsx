"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Scan, Package, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import { QRScannerInput } from "./_components/qr-scanner-input"
import { ManualProductSelector } from "./_components/manual-product-selector"
import { PurchaseCartComponent } from "./_components/purchase-cart"
import { ScanHistory } from "./_components/scan-history"
import { processPurchase, validateCartItems } from "./_lib/actions"
import type { ScannedItem, PurchaseCart, ActivityLogEntry, PurchaseMode } from "./types"

export default function NewPurchasePage() {
  const [purchaseMode, setPurchaseMode] = React.useState<PurchaseMode['mode']>('SCANNER')
  const [cart, setCart] = React.useState<PurchaseCart>({
    items: [],
    totalItems: 0,
    totalValue: 0,
    providers: [],
  })
  const [activities, setActivities] = React.useState<ActivityLogEntry[]>([])
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [scanCount, setScanCount] = React.useState(0)
  const [notes, setNotes] = React.useState("")

  // Update cart calculations when items change
  React.useEffect(() => {
    const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0)
    const totalValue = cart.items.reduce((sum, item) => sum + (item.buyPrice * item.quantity), 0)
    const providers = Array.from(new Set(cart.items.map(item => item.provider)))

    setCart(prev => ({
      ...prev,
      totalItems,
      totalValue,
      providers,
    }))
  }, [cart.items])

  // Add activity log entry
  const addActivity = React.useCallback((activity: Omit<ActivityLogEntry, 'id' | 'timestamp'>) => {
    const newActivity: ActivityLogEntry = {
      ...activity,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: new Date(),
    }
    setActivities(prev => [newActivity, ...prev].slice(0, 50)) // Keep last 50 activities
  }, [])

  // Handle scanned item
  const handleItemScanned = React.useCallback((item: ScannedItem, isDuplicate: boolean) => {
    if (isDuplicate) {
      // Find existing item and increment quantity
      setCart(prev => ({
        ...prev,
        items: prev.items.map(existingItem =>
          existingItem.variantAssignmentId === item.variantAssignmentId
            ? { ...existingItem, quantity: existingItem.quantity + item.quantity }
            : existingItem
        ),
      }))
      
      addActivity({
        type: 'UPDATE',
        message: `Updated quantity for ${item.productName}`,
        productName: item.productName,
        variantDetails: item.variantDetails,
        quantity: item.quantity,
      })
    } else {
      // Add new item to cart
      setCart(prev => ({
        ...prev,
        items: [...prev.items, item],
      }))
      
      addActivity({
        type: 'SCAN',
        message: `Scanned ${item.productName}`,
        productName: item.productName,
        variantDetails: item.variantDetails,
        quantity: item.quantity,
      })
    }
    
    setScanCount(prev => prev + 1)
  }, [addActivity])

  // Handle manually added items
  const handleItemsAdded = React.useCallback((items: ScannedItem[]) => {
    setCart(prev => ({
      ...prev,
      items: [...prev.items, ...items],
    }))

    items.forEach(item => {
      addActivity({
        type: 'MANUAL_ADD',
        message: `Manually added ${item.productName}`,
        productName: item.productName,
        variantDetails: item.variantDetails,
        quantity: item.quantity,
      })
    })
  }, [addActivity])

  // Handle error
  const handleError = React.useCallback((error: string) => {
    addActivity({
      type: 'ERROR',
      message: 'Operation failed',
      error,
    })
  }, [addActivity])

  // Update item quantity
  const handleUpdateQuantity = React.useCallback((itemId: string, quantity: number) => {
    setCart(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === itemId ? { ...item, quantity } : item
      ),
    }))

    const item = cart.items.find(item => item.id === itemId)
    if (item) {
      addActivity({
        type: 'UPDATE',
        message: `Updated quantity to ${quantity}`,
        productName: item.productName,
        quantity,
      })
    }
  }, [cart.items, addActivity])

  // Remove item from cart
  const handleRemoveItem = React.useCallback((itemId: string) => {
    const item = cart.items.find(item => item.id === itemId)
    
    setCart(prev => ({
      ...prev,
      items: prev.items.filter(item => item.id !== itemId),
    }))

    if (item) {
      addActivity({
        type: 'REMOVE',
        message: `Removed ${item.productName}`,
        productName: item.productName,
        variantDetails: item.variantDetails,
      })
    }
  }, [cart.items, addActivity])

  // Clear cart
  const handleClearCart = React.useCallback(() => {
    const itemCount = cart.items.length
    setCart({
      items: [],
      totalItems: 0,
      totalValue: 0,
      providers: [],
    })
    setNotes("") // Clear notes when clearing cart
    
    addActivity({
      type: 'REMOVE',
      message: `Cleared cart (${itemCount} items)`,
    })
    
    toast.success("Cart cleared")
  }, [cart.items.length, addActivity])

  // Clear activity history
  const handleClearHistory = React.useCallback(() => {
    setActivities([])
    toast.success("Activity history cleared")
  }, [])

  // Process purchase
  const handleProcessPurchase = React.useCallback(async (purchaseNotes?: string) => {
    if (cart.items.length === 0) {
      toast.error("Cart is empty")
      return
    }

    setIsProcessing(true)
    
    try {
      // Validate cart items first
      const validation = await validateCartItems(cart.items)
      
      if (!validation.success) {
        toast.error("Validation failed")
        validation.errors?.forEach(error => {
          addActivity({
            type: 'ERROR',
            message: 'Validation error',
            error,
          })
        })
        return
      }

      if (!validation.valid) {
        toast.error("Some items are invalid")
        validation.errors?.forEach(error => {
          addActivity({
            type: 'ERROR',
            message: 'Validation error',
            error,
          })
        })
        return
      }

      // Show warnings if any
      validation.warnings?.forEach(warning => {
        toast.warning(warning)
      })

      // Process the purchase
      const result = await processPurchase(cart.items, purchaseNotes)
      
      if (result.success) {
        toast.success(result.message || "Purchase completed successfully")
        
        addActivity({
          type: 'SCAN', // Using SCAN as success type
          message: `Purchase completed: ${result.totalItems} items for $${result.totalValue?.toFixed(2)}`,
        })
        
        // Clear cart and notes after successful purchase
        setCart({
          items: [],
          totalItems: 0,
          totalValue: 0,
          providers: [],
        })
        setNotes("") // Clear notes
      } else {
        toast.error(result.error || "Purchase failed")
        addActivity({
          type: 'ERROR',
          message: 'Purchase failed',
          error: result.error,
        })
      }
    } catch (error) {
      console.error("Purchase error:", error)
      toast.error("Purchase failed")
      addActivity({
        type: 'ERROR',
        message: 'Purchase failed',
        error: 'Unexpected error occurred',
      })
    } finally {
      setIsProcessing(false)
    }
  }, [cart.items, addActivity])

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/dashboard/purchases">Purchases</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage>New Purchase</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">New Purchase</h1>
          <p className="text-muted-foreground">
            Scan QR codes or manually select products to purchase
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isProcessing ? "secondary" : "default"}>
            {isProcessing ? "Processing" : "Ready"}
          </Badge>
          {cart.items.length > 0 && (
            <Badge variant="outline">
              {cart.totalItems} items in cart
            </Badge>
          )}
        </div>
      </div>

      {/* Status Alert */}
      {cart.items.length > 0 && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>
            Ready to purchase {cart.totalItems} items from {cart.providers.length} provider(s) 
            for a total of ${cart.totalValue.toFixed(2)}
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Input Methods */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Purchase Method</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs value={purchaseMode} onValueChange={(value) => setPurchaseMode(value as PurchaseMode['mode'])}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="SCANNER" className="flex items-center gap-2">
                    <Scan className="h-4 w-4" />
                    Scanner Mode
                  </TabsTrigger>
                  <TabsTrigger value="MANUAL" className="flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Manual Mode
                  </TabsTrigger>
                </TabsList>
                
                                <TabsContent value="SCANNER" className="mt-4">
                  <QRScannerInput
                    onItemScanned={handleItemScanned}
                    onError={handleError}
                    scanCount={scanCount}
                    isProcessing={isProcessing}
                    cartItems={cart.items}
                  />
                </TabsContent>
                
                <TabsContent value="MANUAL" className="mt-4">
                  <ManualProductSelector
                    onItemsAdded={handleItemsAdded}
                    onError={handleError}
                    isProcessing={isProcessing}
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Cart */}
        <div>
          <PurchaseCartComponent
            cart={cart}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onProcessPurchase={handleProcessPurchase}
            isProcessing={isProcessing}
            notes={notes}
            onNotesChange={setNotes}
          />
        </div>
      </div>

      {/* Activity History */}
      <ScanHistory
        activities={activities}
        onClearHistory={handleClearHistory}
      />
    </div>
  )
}
