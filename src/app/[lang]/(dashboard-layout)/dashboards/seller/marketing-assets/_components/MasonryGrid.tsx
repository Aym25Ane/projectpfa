"use client"

import React from "react"

import { cn } from "@/lib/utils"

interface MasonryGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

export default function MasonryGrid({
  children,
  className,
  ...props
}: MasonryGridProps) {
  return (
    <div
      className={cn(
        "columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-3 space-y-3 pb-20",
        className
      )}
      {...props}
    >
      {React.Children.map(children, (child) => (
        <div className="break-inside-avoid mb-3">{child}</div>
      ))}
    </div>
  )
}
