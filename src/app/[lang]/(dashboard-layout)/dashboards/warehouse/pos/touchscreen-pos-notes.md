# Touchscreen POS System

A comprehensive Point of Sale system designed for touchscreen devices in warehouse retail environments.

## Features

### 🔍 Product Discovery

- **QR Code Scanning**: Camera-based barcode scanning with manual input fallback
- **Product Grid**: Visual product browser with search and category filtering
- **Dynamic Variant Selection**: Adapts to different product types (color/size, custom variants, or simple products)

### 🛒 Shopping Experience

- **Touch-Optimized Cart**: Large touch targets (48px+ minimum)
- **Real-time Stock Validation**: Prevents overselling with warehouse stock checks
- **Quantity Controls**: Easy increment/decrement with stock limits
- **Cart Persistence**: localStorage integration for session recovery

### 👥 Customer Management

- **Phone Lookup**: Search existing customers by phone number
- **New Customer Creation**: Quick registration with validation
- **Walk-in Support**: Anonymous purchases without customer data
- **Loyalty Integration**: Link purchases to customer accounts

### 🧾 Order Processing

- **Complete Order Creation**: Full integration with existing order system
- **Warehouse Assignment**: Automatic fulfillment warehouse selection
- **Payment Method Selection**: Support for cash, card, and bank transfer
- **Stock Updates**: Real-time inventory adjustment

### 🖨️ Receipt Generation

- **Professional Receipts**: Formatted for thermal/POS printers
- **Print-Optimized Layout**: 80mm receipt width with proper formatting
- **Order Details**: Complete transaction information with timestamps
- **Store Branding**: Includes warehouse/store information

## Technology Stack

- **Frontend**: Next.js 14 with App Router, React Server Components
- **Database**: Prisma ORM with existing warehouse schema
- **UI**: Tailwind CSS with shadcn/ui components
- **Scanning**: Browser Camera API with QR code detection
- **State Management**: React hooks with localStorage persistence
- **TypeScript**: Full type safety throughout the application

## File Structure

```
/pos/
├── layout.tsx                 # Page layout and metadata
├── page.tsx                   # Main POS page
├── pos-styles.css            # Touchscreen optimizations
├── types.ts                   # TypeScript definitions
├── _components/
│   ├── pos-interface.tsx      # Main POS interface
│   ├── qr-scanner.tsx         # Camera-based scanning
│   ├── product-grid.tsx       # Product display and search
│   ├── variant-selector.tsx   # Dynamic variant selection
│   ├── shopping-cart.tsx      # Cart management
│   ├── customer-form.tsx      # Customer data collection
│   └── order-ticket.tsx       # Receipt generation
├── _hooks/
│   ├── use-cart.ts           # Cart state management
│   └── use-pos-order.ts      # Order creation logic
└── _lib/
    ├── actions.ts            # Server actions
    └── queries.ts            # Database queries
```

## Component Architecture

### POSInterface

Main orchestrator component managing:

- Tab system (QR scanner vs. product grid)
- Modal states (variant selector, customer form, order ticket)
- Cart sidebar integration
- Order workflow coordination

### QRScanner

- Camera access and QR code detection
- Manual barcode input fallback
- Error handling and user feedback
- Integration with product lookup

### ProductGrid

- Responsive grid layout (2-5 columns based on screen size)
- Search functionality with debouncing
- Category filtering
- Product image lazy loading

### VariantSelector

- Dynamic UI based on product variant types
- Color/size combination support
- Custom variant input
- Stock availability validation

### ShoppingCart

- Real-time price calculations
- Quantity controls with stock limits
- Item removal with animations
- Checkout button state management

### CustomerForm

- Phone number validation and formatting
- Existing customer search
- New customer registration
- Anonymous purchase option

### OrderTicket

- Professional receipt layout
- Print optimization (80mm width)
- Complete order information display
- Print and download functionality

## Usage Guidelines

### Touchscreen Optimization

- All interactive elements are minimum 48px for touch targets
- Large buttons and controls for easy finger navigation
- Smooth animations and feedback for better user experience
- Responsive design adapting to various screen sizes

### Workflow Process

1. **Product Selection**: Use QR scanner or browse product grid
2. **Variant Selection**: Choose colors, sizes, or custom options
3. **Add to Cart**: Items added with stock validation
4. **Customer Info**: Optional phone collection for loyalty
5. **Order Creation**: Process payment and generate receipt
6. **Receipt Printing**: Professional receipt with order details

### Error Handling

- Comprehensive error messages for all operations
- Fallback options for camera/scanning failures
- Stock validation with user-friendly messaging
- Network error recovery with retry options

## Integration Points

### Database Schema

- Uses existing `Product`, `Order`, `Customer` models
- Integrates with `WarehouseStock` for inventory management
- Supports `ProductVariantAssignment` for complex variants
- Leverages `DeliveryFee` for order calculations

### Authentication

- Inherits from existing auth system
- Staff-level access required for POS operations
- Warehouse-specific permissions respected

### Stock Management

- Real-time inventory checking
- Automatic stock updates on order creation
- Warehouse-specific stock validation
- Prevents overselling scenarios

## Customization Options

### Styling

- CSS custom properties for brand colors
- Configurable touch target sizes
- Adaptable grid layouts
- Print receipt formatting

### Business Logic

- Configurable delivery fee calculation
- Customizable payment methods
- Flexible customer requirement settings
- Adjustable stock thresholds

### Features

- Toggle QR scanning availability
- Configure product grid columns
- Customize receipt template
- Adjust auto-save intervals

## Performance Considerations

- Lazy loading for product images
- Debounced search queries
- Efficient cart state updates
- Optimized database queries
- CSS-based animations for smooth interactions

## Browser Compatibility

- Modern browsers with Camera API support
- Progressive enhancement for scanning features
- Responsive design for various screen sizes
- Touch event optimization for mobile devices

## Security Features

- Server-side validation for all operations
- Secure customer data handling
- Proper authentication checks
- Input sanitization and validation

## Future Enhancements

- Offline mode with sync capability
- Advanced reporting and analytics
- Multi-language support
- Integration with payment gateways
- Inventory alerts and notifications
