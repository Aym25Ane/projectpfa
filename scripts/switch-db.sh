#!/bin/bash

# Database Switcher Script
# Usage: ./scripts/switch-db.sh [preview|production]

set -e

ENV_FILE=".env.local"

# Production database
PROD_DB_URL="postgresql://affiliatenourhijab_owner:z7hYKGsRqC0T@ep-sparkling-butterfly-a28g0uej-pooler.eu-central-1.aws.neon.tech/affiliatenourhijab?sslmode=require&pgbouncer=true"
PROD_DB_URL_UNPOOLED="postgresql://affiliatenourhijab_owner:z7hYKGsRqC0T@ep-sparkling-butterfly-a28g0uej.eu-central-1.aws.neon.tech/affiliatenourhijab?sslmode=require"

# Preview database (same as production in this case, update if different)
PREVIEW_DB_URL="postgresql://affiliatenourhijab_owner:z7hYKGsRqC0T@ep-sparkling-butterfly-a28g0uej-pooler.eu-central-1.aws.neon.tech/affiliatenourhijab?sslmode=require"
PREVIEW_DB_URL_UNPOOLED="postgresql://affiliatenourhijab_owner:z7hYKGsRqC0T@ep-sparkling-butterfly-a28g0uej.eu-central-1.aws.neon.tech/affiliatenourhijab?sslmode=require"

switch_database() {
    local target=$1
    
    if [ "$target" == "production" ]; then
        echo "🔄 Switching to PRODUCTION database..."
        DB_URL=$PROD_DB_URL
        DB_URL_UNPOOLED=$PROD_DB_URL_UNPOOLED
    elif [ "$target" == "preview" ]; then
        echo "🔄 Switching to PREVIEW database..."
        DB_URL=$PREVIEW_DB_URL
        DB_URL_UNPOOLED=$PREVIEW_DB_URL_UNPOOLED
    else
        echo "❌ Invalid option. Use: preview or production"
        exit 1
    fi
    
    # Update DATABASE_URL in .env.local
    sed -i "s|^DATABASE_URL=.*|DATABASE_URL=\"$DB_URL\"|" $ENV_FILE
    sed -i "s|^DATABASE_URL_UNPOOLED=.*|DATABASE_URL_UNPOOLED=\"$DB_URL_UNPOOLED\"|" $ENV_FILE
    
    # Clear Next.js cache
    echo "🗑️  Clearing Next.js cache..."
    rm -rf .next
    
    # Clear node_modules/.cache if exists
    if [ -d "node_modules/.cache" ]; then
        rm -rf node_modules/.cache
    fi
    
    echo "✅ Switched to $target database!"
    echo ""
    echo "⚠️  IMPORTANT: You must restart the dev server now!"
    echo "   Run: pnpm dev"
}

# Main
if [ -z "$1" ]; then
    echo "Database Switcher"
    echo "================="
    echo ""
    echo "Usage: ./scripts/switch-db.sh [preview|production]"
    echo ""
    echo "Current DATABASE_URL:"
    grep "^DATABASE_URL=" $ENV_FILE | head -1
    exit 0
fi

switch_database $1
