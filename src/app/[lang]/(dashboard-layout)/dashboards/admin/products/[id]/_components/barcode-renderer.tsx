"use client"

import * as React from "react"
import JsBarcode from "jsbarcode"
import qrcode from "qrcode-generator"

type BarcodeType = "EAN13" | "CODE128" | "QR_CODE" | "UPC_A" | "CODE39"

interface BarcodeRendererProps {
  code: string
  type: BarcodeType
  width?: number
  height?: number
  displayValue?: boolean
  fontSize?: number
  className?: string
}

export function BarcodeRenderer({
  code,
  type,
  width = 200,
  height = 80,
  displayValue = true,
  fontSize = 12,
  className = "",
}: BarcodeRendererProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const svgRef = React.useRef<SVGSVGElement>(null)

  React.useEffect(() => {
    if (type === "QR_CODE") {
      // Generate QR Code
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      try {
        const qr = qrcode(0, 'L')
        qr.addData(code)
        qr.make()

        const moduleCount = qr.getModuleCount()
        const cellSize = Math.floor(Math.min(width, height) / moduleCount)
        const margin = 10

        canvas.width = cellSize * moduleCount + margin * 2
        canvas.height = cellSize * moduleCount + margin * 2

        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        ctx.fillStyle = '#000000'
        for (let row = 0; row < moduleCount; row++) {
          for (let col = 0; col < moduleCount; col++) {
            if (qr.isDark(row, col)) {
              ctx.fillRect(
                col * cellSize + margin,
                row * cellSize + margin,
                cellSize,
                cellSize
              )
            }
          }
        }

        // Add text below QR code if displayValue is true
        if (displayValue) {
          ctx.fillStyle = '#000000'
          ctx.font = `${fontSize}px monospace`
          ctx.textAlign = 'center'
          ctx.fillText(
            code,
            canvas.width / 2,
            canvas.height + fontSize + 5
          )
        }
      } catch (error) {
        console.error('Error generating QR code:', error)
        // Fallback for QR code
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = '#000000'
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'center'
        ctx.fillText('QR Error', width / 2, height / 2)
      }
    } else {
      // Generate linear barcode using JsBarcode
      const svg = svgRef.current
      if (!svg) return

      // Validate the code format before generating
      if (!validateBarcodeFormat(code, type)) {
        console.warn(`Invalid ${type} format: ${code}`)
        svg.innerHTML = `
          <rect width="100%" height="100%" fill="white"/>
          <text x="50%" y="40%" text-anchor="middle" fill="black" font-family="monospace" font-size="${fontSize}">
            ${code}
          </text>
          <text x="50%" y="60%" text-anchor="middle" fill="red" font-family="sans-serif" font-size="10">
            Invalid ${type} format
          </text>
          <text x="50%" y="75%" text-anchor="middle" fill="gray" font-family="sans-serif" font-size="8">
            Using fallback display
          </text>
        `
        svg.setAttribute('width', width.toString())
        svg.setAttribute('height', height.toString())
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
        return
      }

      try {
        // Map our types to JsBarcode formats and ensure proper encoding
        let format: string = type
        const options: any = {
          width: 3, // Slightly thicker bars for better scanning
          height: height - (displayValue ? 20 : 0),
          displayValue: displayValue,
          fontSize: fontSize,
          textAlign: "center",
          textPosition: "bottom",
          textMargin: 2,
          fontOptions: "",
          font: "monospace",
          background: "#ffffff",
          lineColor: "#000000",
          margin: 0, // Remove margins for cleaner scanning
          quiet: 10, // Add quiet zones for better scanning
        }

        // Special handling for different barcode types
        if (type === "UPC_A") {
          format = "UPC"
        } else if (type === "CODE128") {
          // Optimize CODE128 for numeric data when possible
          format = "CODE128"
          if (/^\d+$/.test(code)) {
            // Use CODE128C for pure numeric data (more compact)
            options.format = "CODE128C"
          } else {
            // Use CODE128B for alphanumeric data
            options.format = "CODE128B"
          }
          // Ensure proper encoding options
          options.valid = (valid: boolean) => {
            if (!valid) {
              console.warn(`Invalid CODE128 data: ${code}`)
            }
          }
        } else if (type === "CODE39") {
          // CODE39 works better with simple numeric codes
          format = "CODE39"
          // Ensure the code is valid for CODE39
          if (!/^[A-Z0-9\-. $\/+%]+$/.test(code)) {
            // Convert to uppercase and replace invalid characters
            const cleanCode = code.toUpperCase().replace(/[^A-Z0-9\-. $\/+%]/g, '')
            if (cleanCode.length > 0) {
              JsBarcode(svg, cleanCode, { ...options, format })
            } else {
              throw new Error("Invalid CODE39 characters")
            }
          } else {
            JsBarcode(svg, code, { ...options, format })
          }
        } else {
          JsBarcode(svg, code, { ...options, format })
        }

        // For CODE128, if the above didn't work, try without format specification
        if (type === "CODE128" && svg.innerHTML === "") {
          JsBarcode(svg, code, options)
        }

        // Set SVG dimensions
        svg.setAttribute('width', width.toString())
        svg.setAttribute('height', height.toString())
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
      } catch (error) {
        console.error('Error generating barcode:', error)
        
        // Fallback: create a simple text representation
        svg.innerHTML = `
          <rect width="100%" height="100%" fill="white"/>
          <text x="50%" y="40%" text-anchor="middle" fill="black" font-family="monospace" font-size="${fontSize}">
            ${code}
          </text>
          <text x="50%" y="60%" text-anchor="middle" fill="red" font-family="sans-serif" font-size="10">
            Error: ${type} generation failed
          </text>
          <text x="50%" y="75%" text-anchor="middle" fill="gray" font-family="sans-serif" font-size="8">
            Using text fallback
          </text>
        `
        svg.setAttribute('width', width.toString())
        svg.setAttribute('height', height.toString())
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
      }
    }
  }, [code, type, width, height, displayValue, fontSize])

  if (type === "QR_CODE") {
    return (
      <div className={`flex flex-col items-center bg-white ${className}`}>
        <canvas 
          ref={canvasRef}
          className="bg-white"
          style={{ maxWidth: '100%', height: 'auto' }}
        />
      </div>
    )
  }

  return (
    <div className={`flex justify-center bg-white ${className}`}>
      <svg 
        ref={svgRef}
        className="bg-white"
        style={{ maxWidth: '100%', height: 'auto' }}
      />
    </div>
  )
}

// Utility function to validate barcode format
export function validateBarcodeFormat(code: string, type: BarcodeType): boolean {
  switch (type) {
    case "EAN13":
      return /^\d{13}$/.test(code)
    case "UPC_A":
      return /^\d{12}$/.test(code)
    case "CODE128":
      // Accept any printable ASCII characters, prioritize numeric codes for better scanning
      return code.length > 0 && code.length <= 80
    case "CODE39":
      // Allow simple numeric codes (like our 7-digit codes) and traditional CODE39 format
      return (/^[A-Z0-9\-. $\/+%]*$/.test(code) && code.length <= 43) || /^\d{1,10}$/.test(code)
    case "QR_CODE":
      return code.length > 0 && code.length <= 4296
    default:
      return false
  }
}

// Utility function to generate valid barcode codes
export function generateBarcodeCode(type: BarcodeType, productId: number, variantId: number, index: number = 0): string {
  const timestamp = Date.now().toString().slice(-6) // Last 6 digits of timestamp
  
  switch (type) {
    case "EAN13": {
      // Generate 13-digit EAN code using only numbers
      // Format: Country(2) + Company(5) + Product(4) + Check(1)
      const countryCode = "01" // Fixed country code
      const companyCode = productId.toString().padStart(5, '0').slice(-5) // Last 5 digits of product ID
      const productCode = `${variantId.toString().padStart(2, '0')}${index.toString().padStart(2, '0')}` // 4 digits
      
      const base12 = countryCode + companyCode + productCode
      
      // Calculate EAN-13 check digit
      let sum = 0
      for (let i = 0; i < 12; i++) {
        const digit = parseInt(base12[i])
        sum += (i % 2 === 0) ? digit : digit * 3
      }
      const checkDigit = (10 - (sum % 10)) % 10
      
      return base12 + checkDigit.toString()
    }
    
    case "UPC_A": {
      // Generate 12-digit UPC-A code
      const manufacturerCode = productId.toString().padStart(5, '0').slice(-5) // 5 digits
      const productCode = `${variantId.toString().padStart(3, '0')}${index.toString().padStart(3, '0')}`.slice(-5) // 5 digits
      const systemDigit = "0" // Usually 0 for standard UPC
      
      const base11 = systemDigit + manufacturerCode + productCode
      
      // Calculate UPC-A check digit
      let sum = 0
      for (let i = 0; i < 11; i++) {
        const digit = parseInt(base11[i])
        sum += (i % 2 === 0) ? digit * 3 : digit
      }
      const checkDigit = (10 - (sum % 10)) % 10
      
      return base11 + checkDigit.toString()
    }
    
    case "CODE128":
      return `P${productId}V${variantId}I${index}T${timestamp}`
    
    case "CODE39":
      return `P${productId}-V${variantId}-${index}`
    
    case "QR_CODE":
      return JSON.stringify({
        productId,
        variantId,
        index,
        timestamp,
        type: "product_variant",
        // Include more useful data for scanning
        code: `P${productId}-V${variantId}-${index}`
      })
    
    default:
      return `${productId}${variantId}${index}${timestamp}`
  }
}
