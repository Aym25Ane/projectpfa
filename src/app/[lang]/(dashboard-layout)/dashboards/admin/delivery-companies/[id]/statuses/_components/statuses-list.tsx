"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  CheckCircle2,
  CircleDot,
  Hash,
  Loader2,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryCompanyStatusWithRelations } from "../_lib/queries"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  createDeliveryCompanyStatus,
  deleteDeliveryCompanyStatus,
  importDeliveryCompanyStatuses,
} from "../../../_lib/delivery-actions"

interface StatusesListProps {
  companyId: number
  companyName: string
  statuses: DeliveryCompanyStatusWithRelations[]
}

export function StatusesList({
  companyId,
  companyName,
  statuses,
}: StatusesListProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [deleteId, setDeleteId] = React.useState<number | null>(null)

  // Add status form state
  const [newStatus, setNewStatus] = React.useState({
    code: "",
    name: "",
    description: "",
    color: "#6b7280",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    internalStatus: "" as InternalDeliveryStatus | "",
  })

  // CSV import state
  const [csvContent, setCsvContent] = React.useState("")

  const handleAddStatus = async () => {
    if (!newStatus.code || !newStatus.name) {
      toast.error("Code and Name are required")
      return
    }

    setIsLoading(true)
    try {
      const result = await createDeliveryCompanyStatus({
        companyId,
        code: newStatus.code.toUpperCase().replace(/\s+/g, "_"),
        name: newStatus.name,
        description: newStatus.description || undefined,
        color: newStatus.color,
        isTerminal: newStatus.isTerminal,
        isSuccess: newStatus.isSuccess,
        isFailure: newStatus.isFailure,
        internalStatus: newStatus.internalStatus || undefined,
      })

      if (result.success) {
        toast.success("Status created successfully")
        setIsAddDialogOpen(false)
        setNewStatus({
          code: "",
          name: "",
          description: "",
          color: "#6b7280",
          isTerminal: false,
          isSuccess: false,
          isFailure: false,
          internalStatus: "",
        })
      } else {
        toast.error(result.error || "Failed to create status")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleImportCSV = async () => {
    if (!csvContent.trim()) {
      toast.error("Please paste CSV content")
      return
    }

    setIsLoading(true)
    try {
      const result = await importDeliveryCompanyStatuses({
        companyId,
        csvContent,
      })

      if (result.success) {
        toast.success(
          `Imported ${result.data?.imported} statuses, ${result.data?.skipped} skipped`
        )
        setIsImportDialogOpen(false)
        setCsvContent("")
      } else {
        toast.error(result.error || "Failed to import statuses")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteStatus = async (statusId: number) => {
    setIsLoading(true)
    try {
      const result = await deleteDeliveryCompanyStatus(statusId)
      if (result.success) {
        toast.success("Status deleted successfully")
      } else {
        toast.error(result.error || "Failed to delete status")
      }
    } finally {
      setIsLoading(false)
      setDeleteId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header with actions */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">External Statuses</h2>
          <p className="text-sm text-muted-foreground">
            {statuses.length} statuses configured for {companyName}
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog
            open={isImportDialogOpen}
            onOpenChange={setIsImportDialogOpen}
          >
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="mr-2 h-4 w-4" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Import Statuses from CSV</DialogTitle>
                <DialogDescription>
                  Paste CSV content to import multiple statuses at once.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Card className="bg-muted/50">
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">CSV Format</CardTitle>
                    <CardDescription className="text-xs">
                      Use the following columns (header row required):
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="py-2">
                    <code className="text-xs block bg-background p-2 rounded overflow-x-auto">
                      code,name,description,color,isTerminal,isSuccess,isFailure,internalStatus
                    </code>
                    <p className="text-xs text-muted-foreground mt-2">
                      <strong>Required:</strong> code, name
                      <br />
                      <strong>Optional:</strong> description, color (hex),
                      isTerminal (true/false), isSuccess (true/false), isFailure
                      (true/false), internalStatus (enum value)
                    </p>
                    <div className="mt-3">
                      <p className="text-xs font-medium mb-1">Example:</p>
                      <code className="text-xs block bg-background p-2 rounded overflow-x-auto whitespace-pre">
                        {`code,name,description,color,isTerminal,isSuccess,isFailure,internalStatus
PICKED_UP,Picked Up,Package collected by courier,#3b82f6,false,false,false,PICKED_UP
IN_TRANSIT,In Transit,On the way to destination,#6366f1,false,false,false,IN_TRANSIT
DELIVERED,Delivered,Successfully delivered,#22c55e,true,true,false,DELIVERED`}
                      </code>
                    </div>
                  </CardContent>
                </Card>
                <div className="space-y-2">
                  <Label htmlFor="csv-content">CSV Content</Label>
                  <Textarea
                    id="csv-content"
                    value={csvContent}
                    onChange={(e) => setCsvContent(e.target.value)}
                    placeholder="Paste your CSV content here..."
                    className="min-h-[200px] font-mono text-sm"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsImportDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleImportCSV} disabled={isLoading}>
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Import
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Status
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add External Status</DialogTitle>
                <DialogDescription>
                  Create a new status code for {companyName}.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="code">Code *</Label>
                    <Input
                      id="code"
                      value={newStatus.code}
                      onChange={(e) =>
                        setNewStatus({ ...newStatus, code: e.target.value })
                      }
                      placeholder="e.g., IN_TRANSIT"
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={newStatus.name}
                      onChange={(e) =>
                        setNewStatus({ ...newStatus, name: e.target.value })
                      }
                      placeholder="e.g., In Transit"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    value={newStatus.description}
                    onChange={(e) =>
                      setNewStatus({
                        ...newStatus,
                        description: e.target.value,
                      })
                    }
                    placeholder="Optional description..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="color">Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="color"
                        type="color"
                        value={newStatus.color}
                        onChange={(e) =>
                          setNewStatus({ ...newStatus, color: e.target.value })
                        }
                        className="w-12 h-9 p-1"
                      />
                      <Input
                        value={newStatus.color}
                        onChange={(e) =>
                          setNewStatus({ ...newStatus, color: e.target.value })
                        }
                        className="font-mono flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Internal Status Mapping</Label>
                    <Select
                      value={newStatus.internalStatus}
                      onValueChange={(value) =>
                        setNewStatus({
                          ...newStatus,
                          internalStatus: value as InternalDeliveryStatus,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select mapping..." />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(DELIVERY_STATUS_CONFIG).map(
                          ([value, config]) => (
                            <SelectItem key={value} value={value}>
                              <div className="flex items-center gap-2">
                                <div
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: config.color }}
                                />
                                {config.name}
                              </div>
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-3">
                  <Label>Status Flags</Label>
                  <div className="flex flex-wrap gap-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="isTerminal"
                        checked={newStatus.isTerminal}
                        onCheckedChange={(checked) =>
                          setNewStatus({
                            ...newStatus,
                            isTerminal: checked === true,
                          })
                        }
                      />
                      <Label
                        htmlFor="isTerminal"
                        className="text-sm font-normal"
                      >
                        Terminal (final status)
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="isSuccess"
                        checked={newStatus.isSuccess}
                        onCheckedChange={(checked) =>
                          setNewStatus({
                            ...newStatus,
                            isSuccess: checked === true,
                          })
                        }
                      />
                      <Label
                        htmlFor="isSuccess"
                        className="text-sm font-normal"
                      >
                        Success delivery
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="isFailure"
                        checked={newStatus.isFailure}
                        onCheckedChange={(checked) =>
                          setNewStatus({
                            ...newStatus,
                            isFailure: checked === true,
                          })
                        }
                      />
                      <Label
                        htmlFor="isFailure"
                        className="text-sm font-normal"
                      >
                        Failed delivery
                      </Label>
                    </div>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsAddDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleAddStatus} disabled={isLoading}>
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Status
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Statuses Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Color</TableHead>
                <TableHead>Flags</TableHead>
                <TableHead>Internal Mapping</TableHead>
                <TableHead className="text-right">Usage</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statuses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Hash className="h-8 w-8" />
                      <p>No statuses configured</p>
                      <p className="text-sm">
                        Add statuses manually or import from CSV
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                statuses.map((status, index) => (
                  <TableRow key={status.id}>
                    <TableCell className="text-muted-foreground">
                      {index + 1}
                    </TableCell>
                    <TableCell>
                      <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                        {status.code}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{status.name}</span>
                        {status.description && (
                          <span className="text-xs text-muted-foreground">
                            {status.description}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-4 w-4 rounded"
                          style={{ backgroundColor: status.color || "#6b7280" }}
                        />
                        <span className="text-xs font-mono text-muted-foreground">
                          {status.color || "#6b7280"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {status.isTerminal && (
                          <Badge variant="outline" className="text-xs">
                            <CircleDot className="h-3 w-3 mr-1" />
                            Terminal
                          </Badge>
                        )}
                        {status.isSuccess && (
                          <Badge
                            variant="outline"
                            className="text-xs text-green-600 border-green-200"
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Success
                          </Badge>
                        )}
                        {status.isFailure && (
                          <Badge
                            variant="outline"
                            className="text-xs text-red-600 border-red-200"
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            Failure
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {status.statusMapping ? (
                        <div className="flex items-center gap-2">
                          <div
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor:
                                DELIVERY_STATUS_CONFIG[
                                  status.statusMapping.internalStatus
                                ]?.color || "#6b7280",
                            }}
                          />
                          <span className="text-sm">
                            {DELIVERY_STATUS_CONFIG[
                              status.statusMapping.internalStatus
                            ]?.name || status.statusMapping.internalStatus}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">
                          Not mapped
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="text-sm">
                        <span className="font-medium">
                          {status._count.deliveryOrdersWithStatus}
                        </span>
                        <span className="text-muted-foreground"> current</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {status._count.statusHistoryEntries} total uses
                      </div>
                    </TableCell>
                    <TableCell>
                      <AlertDialog
                        open={deleteId === status.id}
                        onOpenChange={(open) =>
                          setDeleteId(open ? status.id : null)
                        }
                      >
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Status?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {status._count.deliveryOrdersWithStatus > 0 ||
                              status._count.statusHistoryEntries > 0 ? (
                                <>
                                  This status is in use and will be deactivated
                                  instead of deleted. It will no longer appear
                                  in new deliveries.
                                </>
                              ) : (
                                <>
                                  This will permanently delete the status &quot;
                                  {status.name}&quot;.
                                </>
                              )}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteStatus(status.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              {isLoading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                "Delete"
                              )}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
