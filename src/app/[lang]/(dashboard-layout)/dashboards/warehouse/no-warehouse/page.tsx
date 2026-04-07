import { AlertTriangle, Mail, Package } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Shell } from "@/components/shell"

export default function NoWarehousePage() {
  return (
    <Shell>
      <div className="flex min-h-[400px] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="rounded-full bg-orange-50 p-4">
                <Package className="h-12 w-12 text-orange-500" />
              </div>
            </div>
            <CardTitle className="text-xl">No Warehouse Assigned</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2 text-orange-600">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm font-medium">
                  Warehouse Access Required
                </span>
              </div>
              <p className="text-muted-foreground text-sm">
                You do not currently have a warehouse assigned to manage. Please
                contact your administrator to assign you to a warehouse.
              </p>
            </div>

            <div className="pt-4 space-y-3">
              <Button variant="outline" className="w-full" asChild>
                <a
                  href="mailto:admin@company.com"
                  className="flex items-center gap-2"
                >
                  <Mail className="h-4 w-4" />
                  Contact Administrator
                </a>
              </Button>

              <p className="text-xs text-muted-foreground">
                Once assigned, you will be able to manage warehouse inventory,
                process orders, and track stock movements.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
