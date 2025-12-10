/**
 * Types for the Product Recommendation System
 *
 * This module defines the types used throughout the recommendation system
 * for seller product recommendations.
 */

export type RecommendationSource =
  | "trending" // From pre-computed trending scores
  | "history" // Based on seller's order history
  | "similar_sellers" // What similar sellers are ordering
  | "engagement" // Based on likes/comments
  | "new" // Recently added products
  | "restocking" // Previously ordered, now restocking

export type ProductRecommendation = {
  productId: number
  score: number // 0-100 normalized score
  sources: RecommendationSource[] // Why this product is recommended
  trendingRank?: number // Position in trending list (if applicable)
  lastOrderedAt?: Date // When seller last ordered this (if applicable)
}

export type RecommendationConfig = {
  // Weight for each signal (should sum to 1.0)
  weights: {
    trending: number // Weight for trending score (default 0.25)
    history: number // Weight for personal history (default 0.35)
    similarSellers: number // Weight for similar seller patterns (default 0.20)
    engagement: number // Weight for likes/comments (default 0.05)
    stockAvailability: number // Weight for stock levels (default 0.10)
    newness: number // Weight for recently added products (default 0.05)
  }
  // Filters
  excludeRecentlyOrdered?: number // Days to exclude recently ordered products
  minStockLevel?: number // Minimum stock to include
  maxResults?: number // Maximum recommendations to return
}

export const DEFAULT_RECOMMENDATION_CONFIG: RecommendationConfig = {
  weights: {
    trending: 0.25,
    history: 0.35,
    similarSellers: 0.2,
    engagement: 0.05,
    stockAvailability: 0.1,
    newness: 0.05,
  },
  excludeRecentlyOrdered: 7, // Exclude products ordered in last 7 days
  minStockLevel: 1,
  maxResults: 20,
}

export type TrendingScoreData = {
  productId: number
  warehouseId: number
  orderCount7d: number
  orderCount30d: number
  quantitySold7d: number
  quantitySold30d: number
  uniqueBuyers7d: number
  uniqueBuyers30d: number
  engagementScore: number
  trendingScore: number
}

export type SellerPreferencesData = {
  sellerId: string
  favoriteCategories: number[]
  hiddenProducts: number[]
  lastActivity: Date
}

export type RecommendationContext = {
  sellerId: string
  warehouseId: number
  sellerType: string
  preferences?: SellerPreferencesData | null
}
