"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

import { Input } from "@/components/ui/input"

interface ColorPickerProps {
  value?: string
  onChange?: (value: string) => void
  className?: string
  disabled?: boolean
}

export function ColorPicker({
  value = "#000000",
  onChange,
  className,
  disabled,
}: ColorPickerProps) {
  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newColor = e.target.value
    onChange?.(newColor)
  }

  return (
    <div className={cn("flex gap-2", className)}>
      {/* HTML Color Input */}
      <input
        type="color"
        value={value || "#000000"}
        onChange={handleColorChange}
        disabled={disabled}
        className={cn(
          "w-12 h-10 border-2 border-input rounded-md cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
          "bg-background"
        )}
        title="Pick a color"
      />
      {/* Display Input (Read-only) */}
      <Input
        value={value || "#000000"}
        readOnly
        placeholder="#000000"
        className="flex-1 bg-muted"
        disabled={disabled}
      />
    </div>
  )
}
