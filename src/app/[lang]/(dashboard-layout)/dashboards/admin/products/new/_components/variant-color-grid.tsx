"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

interface VariantColorGridProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  variantsByColor: Record<string, any[]>
}

export function VariantColorGrid({ variantsByColor }: VariantColorGridProps) {
  const [, setSelectedColor] = useState<string | null>(null)

  // Get all unique sizes across all variants
  const allSizes = Array.from(
    new Set(
      Object.values(variantsByColor)
        .flat()
        .map((variant) => variant.size?.name)
        .filter(Boolean),
    ),
  ).sort()

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <Table className="border-collapse">
          <TableHeader>
            <TableRow>
              <TableHead className="w-32 font-bold">Color / Size</TableHead>
              {allSizes.map((size) => (
                <TableHead key={size} className="text-center font-bold">
                  {size}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Object.entries(variantsByColor).map(([colorName, variants]) => {
              const hexCode = variants[0]?.color?.hexCode || "#ccc"

              return (
                <TableRow key={colorName}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full border" style={{ backgroundColor: hexCode }} />
                      {colorName}
                    </div>
                  </TableCell>

                  {allSizes.map((size) => {
                    const variant = variants.find((v) => v.size?.name === size)

                    return (
                      <TableCell key={size} className="text-center p-1">
                        {variant ? (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div
                                  className={cn(
                                    "w-10 h-10 mx-auto rounded-md border cursor-pointer transition-all",
                                    "hover:scale-110 hover:shadow-md",
                                  )}
                                  style={{ backgroundColor: hexCode }}
                                >
                                  {variant.stock > 0 && (
                                    <Badge variant="outline" className="absolute -top-2 -right-2 bg-background">
                                      {variant.stock}
                                    </Badge>
                                  )}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <div className="space-y-1">
                                  <p className="font-medium">
                                    {colorName} / {size}
                                  </p>
                                  <p className="text-xs">SKU: {variant.sku}</p>
                                  <p className="text-xs">Stock: {variant.stock}</p>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        ) : (
                          <div className="text-muted-foreground text-sm">none</div>
                        )}
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 mt-6">
        {Object.entries(variantsByColor).map(([colorName, variants]) => {
          const hexCode = variants[0]?.color?.hexCode || "#ccc"
          const totalStock = variants.reduce((sum, v) => sum + v.stock, 0)

          return (
            <Dialog key={colorName}>
              <DialogTrigger asChild>
                <Card
                  className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setSelectedColor(colorName)}
                >
                  <div className="h-20 w-full" style={{ backgroundColor: hexCode }} />
                  <CardContent className="p-3">
                    <div className="font-medium truncate">{colorName}</div>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-xs text-muted-foreground">{variants.length} variants</span>
                      <Badge variant={totalStock > 0 ? "outline" : "secondary"} className="text-xs">
                        Stock: {totalStock}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center">
                    <div className="w-4 h-4 rounded-full mr-2" style={{ backgroundColor: hexCode }} />
                    {colorName} Variants
                  </DialogTitle>
                </DialogHeader>
                <Tabs defaultValue="grid">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="grid">Grid View</TabsTrigger>
                    <TabsTrigger value="table">Table View</TabsTrigger>
                  </TabsList>
                  <TabsContent value="grid" className="pt-4">
                    <div className="grid grid-cols-2 gap-3">
                      {variants.map((variant) => (
                        <Card key={variant.id} className="overflow-hidden">
                          <CardContent className="p-3">
                            <div className="flex justify-between items-center">
                              <Badge className="mb-2">{variant.size?.name || "N/A"}</Badge>
                              <Badge variant={variant.stock > 0 ? "outline" : "secondary"}>
                                Stock: {variant.stock}
                              </Badge>
                            </div>
                            <div className="text-xs font-mono mt-2 truncate">{variant.sku}</div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </TabsContent>
                  <TabsContent value="table" className="pt-4">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Size</TableHead>
                            <TableHead>SKU</TableHead>
                            <TableHead>Stock</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {variants.map((variant) => (
                            <TableRow key={variant.id}>
                              <TableCell className="font-medium">{variant.size?.name || "N/A"}</TableCell>
                              <TableCell className="font-mono text-xs">{variant.sku}</TableCell>
                              <TableCell>{variant.stock}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </TabsContent>
                </Tabs>
              </DialogContent>
            </Dialog>
          )
        })}
      </div>
    </div>
  )
}
