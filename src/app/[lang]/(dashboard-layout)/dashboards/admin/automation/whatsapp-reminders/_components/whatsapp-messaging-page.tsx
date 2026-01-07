"use client"

import * as React from "react"
import Image from "next/image"
import { toast } from "sonner"
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileText,
  History,
  ImageIcon,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  Send,
  Users,
  X,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type {
  MessageHistoryEntry,
  MessageTemplate,
  ProductForStock,
  WhatsAppGroupForMessaging,
} from "../_lib/messaging-queries"

import { cn } from "@/lib/utils"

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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  sendMessageToGroups,
  sendStockUpdateToGroups,
  sendTemplateToGroups,
} from "../_lib/messaging-actions"

// =============================================================================
// Types
// =============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Dictionary = Record<string, any>

interface WhatsAppMessagingPageProps {
  groups: WhatsAppGroupForMessaging[]
  products: ProductForStock[]
  recentMessages: MessageHistoryEntry[]
  templates: MessageTemplate[]
  dictionary?: Dictionary
  locale: LocaleType
}

type MessageType = "stock" | "custom" | "template"

// =============================================================================
// Helper function for i18n
// =============================================================================

function t(
  dict: Dictionary | undefined,
  path: string,
  fallback: string,
  replacements?: Record<string, string | number>
): string {
  if (!dict) return applyReplacements(fallback, replacements)

  const keys = path.split(".")
  let value: unknown = dict

  for (const key of keys) {
    if (value && typeof value === "object" && key in value) {
      value = (value as Record<string, unknown>)[key]
    } else {
      return applyReplacements(fallback, replacements)
    }
  }

  if (typeof value === "string") {
    return applyReplacements(value, replacements)
  }

  return applyReplacements(fallback, replacements)
}

function applyReplacements(
  text: string,
  replacements?: Record<string, string | number>
): string {
  if (!replacements) return text
  let result = text
  for (const [key, value] of Object.entries(replacements)) {
    result = result.replace(`{${key}}`, String(value))
  }
  return result
}

// =============================================================================
// Main Component
// =============================================================================

export function WhatsAppMessagingPage({
  groups,
  products,
  recentMessages: initialMessages,
  templates,
  dictionary,
  locale,
}: WhatsAppMessagingPageProps) {
  const isRTL = locale === "ar"
  const [activeTab, setActiveTab] = React.useState<MessageType>("stock")
  const [selectedGroups, setSelectedGroups] = React.useState<string[]>([])
  const [selectedProducts, setSelectedProducts] = React.useState<number[]>([])
  const [customMessage, setCustomMessage] = React.useState("")
  const [introText, setIntroText] = React.useState("")
  const [selectedImage, setSelectedImage] = React.useState<string | null>(null)
  const [selectedTemplate, setSelectedTemplate] =
    React.useState<MessageTemplate | null>(null)
  const [groupSearch, setGroupSearch] = React.useState("")
  const [productSearch, setProductSearch] = React.useState("")
  const [isPending, startTransition] = React.useTransition()
  const [recentMessages] = React.useState(initialMessages)
  const [copiedPreview, setCopiedPreview] = React.useState(false)
  const [expandedProducts, setExpandedProducts] = React.useState<Set<number>>(
    new Set()
  )

  // Filter groups by search
  const filteredGroups = React.useMemo(() => {
    if (!groupSearch.trim()) return groups
    const search = groupSearch.toLowerCase()
    return groups.filter((g) => g.name.toLowerCase().includes(search))
  }, [groups, groupSearch])

  // Filter products by search
  const filteredProducts = React.useMemo(() => {
    if (!productSearch.trim()) return products
    const search = productSearch.toLowerCase()
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.code.toLowerCase().includes(search)
    )
  }, [products, productSearch])

  // Get selected products data
  const selectedProductsData = React.useMemo(() => {
    return products.filter((p) => selectedProducts.includes(p.id))
  }, [products, selectedProducts])

  // Build preview message
  const previewMessage = React.useMemo(() => {
    if (activeTab === "custom") {
      return customMessage
    }

    if (activeTab === "template" && selectedTemplate) {
      return selectedTemplate.content
    }

    if (activeTab === "stock" && selectedProductsData.length > 0) {
      const lines: string[] = []

      if (introText) {
        lines.push(introText)
        lines.push("")
      }

      lines.push(
        "📦 *" +
          t(dictionary, "composer.tabs.stockUpdate", "Stock Update") +
          "*"
      )
      lines.push("─".repeat(20))
      lines.push("")

      selectedProductsData.forEach((product, index) => {
        lines.push(`*${index + 1}. ${product.name}*`)
        lines.push(`📌 ${product.code}`)
        lines.push("")

        // For color/size products, show matrix format with borders
        if (product.variantType === "COLOR_SIZE" && product.colors.length > 0) {
          const colWidth = 4
          const colorColWidth = 6
          const sizes = product.sizes
          const colors = product.colors

          // Build bordered table
          const topBorder =
            "┌" +
            "─".repeat(colorColWidth) +
            sizes.map(() => "┬" + "─".repeat(colWidth)).join("") +
            "┐"
          const midBorder =
            "├" +
            "─".repeat(colorColWidth) +
            sizes.map(() => "┼" + "─".repeat(colWidth)).join("") +
            "┤"
          const botBorder =
            "└" +
            "─".repeat(colorColWidth) +
            sizes.map(() => "┴" + "─".repeat(colWidth)).join("") +
            "┘"

          // Header row
          const headerCells = sizes.map((s) =>
            s.substring(0, colWidth).padStart(colWidth)
          )
          const headerRow =
            "│" +
            " ".repeat(colorColWidth) +
            headerCells.map((c) => "│" + c).join("") +
            "│"

          lines.push(topBorder)
          lines.push(headerRow)
          lines.push(midBorder)

          // Data rows
          colors.forEach((color, idx) => {
            const colorCell = color
              .substring(0, colorColWidth)
              .padEnd(colorColWidth)
            const stockCells = sizes.map((size) => {
              const stock = product.stockMatrix[color]?.[size]?.available ?? 0
              const val = stock > 0 ? String(stock) : "-"
              return val.padStart(colWidth)
            })
            const dataRow =
              "│" + colorCell + stockCells.map((c) => "│" + c).join("") + "│"
            lines.push(dataRow)
            if (idx < colors.length - 1) {
              lines.push(midBorder)
            }
          })

          lines.push(botBorder)
        } else {
          // For other variants, show list format
          const availableVariants = product.variants.filter(
            (v) => v.available > 0
          )
          if (availableVariants.length > 0) {
            availableVariants.slice(0, 5).forEach((variant) => {
              lines.push(`   • ${variant.name}: *${variant.available}*`)
            })
            if (availableVariants.length > 5) {
              lines.push(`   ... +${availableVariants.length - 5}`)
            }
          } else {
            lines.push(
              "   ⚠️ " +
                t(dictionary, "composer.stockUpdate.outOfStock", "Out of stock")
            )
          }
        }

        lines.push("")
      })

      lines.push("─".repeat(20))
      lines.push(`📱 ${t(dictionary, "send.button", "Send Message")}`)

      return lines.join("\n")
    }

    return ""
  }, [
    activeTab,
    customMessage,
    selectedTemplate,
    selectedProductsData,
    introText,
    dictionary,
  ])

  // Toggle group selection
  const toggleGroup = (groupId: string) => {
    setSelectedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    )
  }

  // Toggle product selection
  const toggleProduct = (productId: number) => {
    setSelectedProducts((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    )
  }

  // Toggle product expansion
  const toggleProductExpansion = (productId: number) => {
    setExpandedProducts((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }

  // Select all groups
  const selectAllGroups = () => {
    if (selectedGroups.length === filteredGroups.length) {
      setSelectedGroups([])
    } else {
      setSelectedGroups(filteredGroups.map((g) => g.id))
    }
  }

  // Copy preview to clipboard
  const copyPreview = async () => {
    await navigator.clipboard.writeText(previewMessage)
    setCopiedPreview(true)
    setTimeout(() => setCopiedPreview(false), 2000)
  }

  // Handle send
  const handleSend = () => {
    if (selectedGroups.length === 0) {
      toast.error(
        t(
          dictionary,
          "validation.selectGroup",
          "Please select at least one group"
        )
      )
      return
    }

    startTransition(async () => {
      let result

      if (activeTab === "stock") {
        if (selectedProducts.length === 0) {
          toast.error(
            t(
              dictionary,
              "validation.selectProduct",
              "Please select at least one product"
            )
          )
          return
        }
        result = await sendStockUpdateToGroups(
          selectedGroups,
          selectedProducts,
          introText || undefined,
          selectedImage || undefined
        )
      } else if (activeTab === "custom") {
        if (!customMessage.trim()) {
          toast.error(
            t(dictionary, "validation.enterMessage", "Please enter a message")
          )
          return
        }
        result = await sendMessageToGroups(selectedGroups, customMessage)
      } else if (activeTab === "template") {
        if (!selectedTemplate) {
          toast.error(
            t(
              dictionary,
              "validation.selectTemplate",
              "Please select a template"
            )
          )
          return
        }
        result = await sendTemplateToGroups(
          selectedGroups,
          selectedTemplate.content,
          selectedTemplate.name
        )
      }

      if (result?.success) {
        toast.success(
          t(
            dictionary,
            "send.success",
            "Successfully sent to {count} group(s)",
            { count: result.sentCount }
          )
        )
        if (result.failedCount > 0) {
          toast.warning(
            t(
              dictionary,
              "send.partialSuccess",
              "Failed to send to {count} group(s)",
              { count: result.failedCount }
            )
          )
        }
        // Reset selections
        setSelectedGroups([])
        setSelectedProducts([])
        setCustomMessage("")
        setIntroText("")
        setSelectedImage(null)
        setSelectedTemplate(null)
      } else {
        toast.error(
          result?.error ||
            t(dictionary, "send.error", "An error occurred while sending")
        )
      }
    })
  }

  return (
    <div className="space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatsCard
          icon={Users}
          value={groups.length}
          description={t(dictionary, "stats.activeGroups", "active groups")}
          color="blue"
        />
        <StatsCard
          icon={Package}
          value={products.length}
          description={t(
            dictionary,
            "stats.availableProducts",
            "available products"
          )}
          color="green"
        />
        <StatsCard
          icon={Send}
          value={recentMessages.length}
          description={t(dictionary, "stats.sentMessages", "messages sent")}
          color="purple"
        />
        <StatsCard
          icon={CheckCircle2}
          value={`${Math.round(
            (recentMessages.filter((m) => m.status === "SENT").length /
              Math.max(recentMessages.length, 1)) *
              100
          )}%`}
          description={t(dictionary, "stats.deliveryRate", "delivery rate")}
          color="amber"
        />
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Message Composer */}
        <div className="lg:col-span-2 space-y-6">
          {/* Message Type Tabs */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                {t(dictionary, "composer.title", "Create Message")}
              </CardTitle>
              <CardDescription>
                {t(
                  dictionary,
                  "composer.description",
                  "Choose the type of message you want to send"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as MessageType)}
              >
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="stock" className="gap-2">
                    <Package className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {t(
                        dictionary,
                        "composer.tabs.stockUpdate",
                        "Stock Update"
                      )}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="custom" className="gap-2">
                    <MessageSquare className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {t(
                        dictionary,
                        "composer.tabs.customMessage",
                        "Custom Message"
                      )}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="template" className="gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {t(dictionary, "composer.tabs.templates", "Templates")}
                    </span>
                  </TabsTrigger>
                </TabsList>

                {/* Stock Update Tab */}
                <TabsContent value="stock" className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>
                      {t(
                        dictionary,
                        "composer.stockUpdate.introLabel",
                        "Introduction text (optional)"
                      )}
                    </Label>
                    <Input
                      placeholder={t(
                        dictionary,
                        "composer.stockUpdate.introPlaceholder",
                        "e.g. Good morning! Here's the stock update..."
                      )}
                      value={introText}
                      onChange={(e) => setIntroText(e.target.value)}
                    />
                  </div>

                  {/* Image Selection (Optional) */}
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" />
                      {t(
                        dictionary,
                        "composer.stockUpdate.selectImage",
                        "Attach Image (optional)"
                      )}
                    </Label>
                    {selectedImage ? (
                      <div className="relative inline-block">
                        <div className="relative w-24 h-24 rounded-lg overflow-hidden border">
                          <Image
                            src={selectedImage}
                            alt="Selected"
                            fill
                            className="object-cover"
                            sizes="96px"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedImage(null)}
                          className="absolute -top-2 -end-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow-md hover:bg-destructive/90"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {/* Show images from selected products */}
                        {selectedProductsData.length > 0 ? (
                          <>
                            {selectedProductsData
                              .flatMap((p) =>
                                p.images.slice(0, 2).map((img, idx) => ({
                                  url: img,
                                  productName: p.name,
                                  key: `${p.id}-${idx}`,
                                }))
                              )
                              .slice(0, 6)
                              .map((item) => (
                                <button
                                  key={item.key}
                                  type="button"
                                  onClick={() => setSelectedImage(item.url)}
                                  className="relative w-16 h-16 rounded-lg overflow-hidden border hover:ring-2 hover:ring-primary transition-all"
                                  title={item.productName}
                                >
                                  <Image
                                    src={item.url}
                                    alt={item.productName}
                                    fill
                                    className="object-cover"
                                    sizes="64px"
                                  />
                                </button>
                              ))}
                          </>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            {t(
                              dictionary,
                              "composer.stockUpdate.selectProductsFirst",
                              "Select products to see available images"
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>
                        {t(
                          dictionary,
                          "composer.stockUpdate.selectProducts",
                          "Select Products"
                        )}{" "}
                        ({selectedProducts.length})
                      </Label>
                      <div className="relative w-64">
                        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder={t(
                            dictionary,
                            "composer.stockUpdate.searchProducts",
                            "Search for a product..."
                          )}
                          className="ps-9"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                        />
                      </div>
                    </div>
                    <ScrollArea className="h-[400px] border rounded-lg">
                      <div className="p-2 space-y-2">
                        {filteredProducts.map((product) => (
                          <ProductItemWithMatrix
                            key={product.id}
                            product={product}
                            isSelected={selectedProducts.includes(product.id)}
                            isExpanded={expandedProducts.has(product.id)}
                            onToggleSelect={() => toggleProduct(product.id)}
                            onToggleExpand={() =>
                              toggleProductExpansion(product.id)
                            }
                            dictionary={dictionary}
                          />
                        ))}
                        {filteredProducts.length === 0 && (
                          <div className="text-center py-8 text-muted-foreground">
                            {t(
                              dictionary,
                              "composer.stockUpdate.noProducts",
                              "No matching products"
                            )}
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </TabsContent>

                {/* Custom Message Tab */}
                <TabsContent value="custom" className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>
                      {t(
                        dictionary,
                        "composer.customMessage.label",
                        "Write your message"
                      )}
                    </Label>
                    <Textarea
                      placeholder={t(
                        dictionary,
                        "composer.customMessage.placeholder",
                        "Write your message here..."
                      )}
                      className="min-h-[200px] resize-none"
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t(
                        dictionary,
                        "composer.customMessage.hint",
                        "You can use *text* for bold and _text_ for italic"
                      )}
                    </p>
                  </div>
                </TabsContent>

                {/* Template Tab */}
                <TabsContent value="template" className="space-y-4 mt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {templates.map((template) => (
                      <TemplateCard
                        key={template.id}
                        template={template}
                        isSelected={selectedTemplate?.id === template.id}
                        onSelect={() => setSelectedTemplate(template)}
                        dictionary={dictionary}
                      />
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Preview */}
          {previewMessage && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Eye className="h-4 w-4" />
                    {t(dictionary, "preview.title", "Message Preview")}
                  </CardTitle>
                  <Button variant="ghost" size="sm" onClick={copyPreview}>
                    {copiedPreview ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span className="ms-2">
                      {t(dictionary, "preview.copy", "Copy")}
                    </span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="bg-[#e5ddd5] dark:bg-zinc-800 rounded-lg p-4 font-mono">
                  <div className="bg-[#dcf8c6] dark:bg-zinc-700 rounded-lg p-3 shadow-sm max-w-[90%] ms-auto">
                    <pre
                      className="text-sm whitespace-pre-wrap text-gray-800 dark:text-gray-200"
                      dir="auto"
                    >
                      {previewMessage}
                    </pre>
                    <div className="text-[10px] text-gray-500 text-end mt-1">
                      {new Date().toLocaleTimeString(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Groups & Send */}
        <div className="space-y-6">
          {/* Group Selection */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  {t(dictionary, "groups.title", "Groups")}
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={selectAllGroups}>
                  {selectedGroups.length === filteredGroups.length
                    ? t(dictionary, "groups.deselectAll", "Deselect all")
                    : t(dictionary, "groups.selectAll", "Select all")}
                </Button>
              </div>
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t(dictionary, "groups.search", "Search...")}
                  className="ps-9"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[250px]">
                <div className="space-y-2">
                  {filteredGroups.map((group) => (
                    <GroupItem
                      key={group.id}
                      group={group}
                      isSelected={selectedGroups.includes(group.id)}
                      onToggle={() => toggleGroup(group.id)}
                      dictionary={dictionary}
                    />
                  ))}
                  {filteredGroups.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      {groups.length === 0
                        ? t(
                            dictionary,
                            "groups.noGroups",
                            "No groups available. Create a group from the WhatsApp page."
                          )
                        : t(
                            dictionary,
                            "groups.noMatching",
                            "No matching groups"
                          )}
                    </div>
                  )}
                </div>
              </ScrollArea>

              {selectedGroups.length > 0 && (
                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium">
                    {t(
                      dictionary,
                      "groups.selected",
                      "{count} group(s) selected",
                      { count: selectedGroups.length }
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(
                      dictionary,
                      "groups.willReceive",
                      "Message will be sent to {count} members",
                      {
                        count: groups
                          .filter((g) => selectedGroups.includes(g.id))
                          .reduce((sum, g) => sum + g.participantCount, 0),
                      }
                    )}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Send Button */}
          <Button
            className="w-full h-12 text-lg gap-2"
            size="lg"
            onClick={handleSend}
            disabled={isPending || selectedGroups.length === 0}
          >
            {isPending ? (
              <>
                <RefreshCw className="h-5 w-5 animate-spin" />
                {t(dictionary, "send.sending", "Sending...")}
              </>
            ) : (
              <>
                <Send className="h-5 w-5" />
                {t(dictionary, "send.button", "Send Message")}
              </>
            )}
          </Button>

          {/* Recent Messages */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4" />
                {t(dictionary, "history.title", "Recent Messages")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[200px]">
                <div className="space-y-3">
                  {recentMessages.slice(0, 10).map((msg) => (
                    <MessageHistoryItem
                      key={msg.id}
                      message={msg}
                      dictionary={dictionary}
                      locale={locale}
                    />
                  ))}
                  {recentMessages.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      {t(
                        dictionary,
                        "history.noMessages",
                        "No previous messages"
                      )}
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// Sub Components
// =============================================================================

function StatsCard({
  icon: Icon,
  value,
  description,
  color,
}: {
  icon: React.ElementType
  value: string | number
  description: string
  color: "blue" | "green" | "purple" | "amber"
}) {
  const colorClasses = {
    blue: "bg-blue-500/10 text-blue-500",
    green: "bg-green-500/10 text-green-500",
    purple: "bg-purple-500/10 text-purple-500",
    amber: "bg-amber-500/10 text-amber-500",
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-4">
          <div className={cn("p-3 rounded-lg", colorClasses[color])}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function GroupItem({
  group,
  isSelected,
  onToggle,
  dictionary,
}: {
  group: WhatsAppGroupForMessaging
  isSelected: boolean
  onToggle: () => void
  dictionary?: Dictionary
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors",
        isSelected
          ? "bg-primary/10 border border-primary/20"
          : "hover:bg-muted border border-transparent"
      )}
      onClick={onToggle}
    >
      <Checkbox checked={isSelected} />
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{group.name}</p>
        <p className="text-xs text-muted-foreground">
          {t(dictionary, "groups.members", "{count} member(s)", {
            count: group.participantCount,
          })}
        </p>
      </div>
    </div>
  )
}

function ProductItemWithMatrix({
  product,
  isSelected,
  isExpanded,
  onToggleSelect,
  onToggleExpand,
  dictionary,
}: {
  product: ProductForStock
  isSelected: boolean
  isExpanded: boolean
  onToggleSelect: () => void
  onToggleExpand: () => void
  dictionary?: Dictionary
}) {
  const hasMatrix =
    product.variantType === "COLOR_SIZE" && product.colors.length > 0

  return (
    <div
      className={cn(
        "rounded-lg border transition-colors",
        isSelected
          ? "bg-primary/5 border-primary/30"
          : "border-border hover:bg-muted/50"
      )}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 p-3 cursor-pointer"
        onClick={onToggleSelect}
      >
        <Checkbox checked={isSelected} />
        {product.images[0] && (
          <div className="relative w-12 h-12 rounded-md overflow-hidden flex-shrink-0">
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              className="object-cover"
              sizes="48px"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">{product.name}</p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{product.code}</span>
            <span>•</span>
            <span
              className={cn(
                product.totalStock > 0 ? "text-green-600" : "text-red-500"
              )}
            >
              {product.totalStock}{" "}
              {t(dictionary, "composer.stockUpdate.available", "available")}
            </span>
          </div>
        </div>
        {hasMatrix && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand()
            }}
          >
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        )}
        <Badge variant={product.totalStock > 10 ? "default" : "secondary"}>
          {product.colors.length > 0
            ? `${product.colors.length} ${t(dictionary, "composer.stockUpdate.colors", "colors")}`
            : `${product.variants.length}`}
        </Badge>
      </div>

      {/* Stock Matrix (Collapsible) */}
      {hasMatrix && isExpanded && (
        <div className="px-3 pb-3">
          <div className="overflow-x-auto">
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20 text-start">
                    {t(dictionary, "stockMatrix.color", "Color")}
                  </TableHead>
                  {product.sizes.map((size) => (
                    <TableHead key={size} className="text-center w-12">
                      {size}
                    </TableHead>
                  ))}
                  <TableHead className="text-center w-12 font-bold">
                    {t(dictionary, "stockMatrix.total", "Total")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {product.colors.map((color) => {
                  const rowTotal = product.sizes.reduce(
                    (sum, size) =>
                      sum +
                      (product.stockMatrix[color]?.[size]?.available ?? 0),
                    0
                  )
                  return (
                    <TableRow key={color}>
                      <TableCell className="font-medium">{color}</TableCell>
                      {product.sizes.map((size) => {
                        const stock =
                          product.stockMatrix[color]?.[size]?.available ?? 0
                        return (
                          <TableCell
                            key={size}
                            className={cn(
                              "text-center",
                              stock > 0
                                ? "text-green-600 font-medium"
                                : "text-muted-foreground"
                            )}
                          >
                            {stock > 0
                              ? stock
                              : t(dictionary, "stockMatrix.noStock", "-")}
                          </TableCell>
                        )
                      })}
                      <TableCell className="text-center font-bold">
                        {rowTotal}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Non-matrix variants (for custom variants) */}
      {!hasMatrix && isExpanded && product.variants.length > 0 && (
        <div className="px-3 pb-3">
          <div className="grid grid-cols-2 gap-1 text-xs">
            {product.variants.slice(0, 10).map((variant) => (
              <div
                key={variant.id}
                className={cn(
                  "flex justify-between p-1 rounded",
                  variant.available > 0
                    ? "bg-green-50 dark:bg-green-950"
                    : "bg-muted"
                )}
              >
                <span className="truncate">{variant.name}</span>
                <span
                  className={
                    variant.available > 0
                      ? "text-green-600 font-medium"
                      : "text-muted-foreground"
                  }
                >
                  {variant.available}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TemplateCard({
  template,
  isSelected,
  onSelect,
  dictionary,
}: {
  template: MessageTemplate
  isSelected: boolean
  onSelect: () => void
  dictionary?: Dictionary
}) {
  const typeIcons: Record<string, string> = {
    GREETING: "👋",
    STOCK: "📦",
    PROMO: "🎉",
    CUSTOM: "✏️",
  }

  const typeLabels: Record<string, string> = {
    GREETING: t(dictionary, "composer.templates.greeting", "Greeting"),
    STOCK: t(dictionary, "composer.templates.stock", "Stock"),
    PROMO: t(dictionary, "composer.templates.promo", "Promotion"),
    CUSTOM: t(dictionary, "composer.templates.custom", "Custom"),
  }

  return (
    <div
      className={cn(
        "p-4 rounded-lg cursor-pointer transition-all border-2",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-muted hover:border-muted-foreground/20"
      )}
      onClick={onSelect}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">{typeIcons[template.type]}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium">{template.name}</p>
            <Badge variant="outline" className="text-[10px]">
              {typeLabels[template.type]}
            </Badge>
          </div>
          <p
            className="text-xs text-muted-foreground line-clamp-2 mt-1"
            dir="auto"
          >
            {template.content}
          </p>
        </div>
        {isSelected && (
          <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
        )}
      </div>
    </div>
  )
}

function MessageHistoryItem({
  message,
  dictionary,
  locale,
}: {
  message: MessageHistoryEntry
  dictionary?: Dictionary
  locale: LocaleType
}) {
  const typeLabels: Record<string, string> = {
    STOCK_UPDATE: t(dictionary, "history.types.STOCK_UPDATE", "Stock update"),
    CUSTOM: t(dictionary, "history.types.CUSTOM", "Custom message"),
    TEMPLATE: t(dictionary, "history.types.TEMPLATE", "Template"),
  }

  const statusIcons = {
    SENT: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    DELIVERED: <CheckCircle2 className="h-4 w-4 text-blue-500" />,
    FAILED: <XCircle className="h-4 w-4 text-red-500" />,
  }

  return (
    <div className="flex items-start gap-3 text-sm">
      {statusIcons[message.status]}
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{message.groupName}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-[10px]">
            {typeLabels[message.messageType]}
          </Badge>
          <span>
            {new Date(message.sentAt).toLocaleDateString(locale, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </div>
    </div>
  )
}
