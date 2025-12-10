/**
 * Product Recommendation System
 *
 * This module provides personalized product recommendations for sellers
 * based on trending products, order history, and engagement patterns.
 *
 * @example
 * ```ts
 * import { getRecommendedProducts, updateSellerPreferences } from '@/lib/recommendations'
 *
 * // Get recommendations
 * const recommendations = await getRecommendedProducts({
 *   sellerId: 'user_123',
 *   warehouseId: 1,
 *   sellerType: 'NORMAL'
 * })
 *
 * // Update preferences
 * await updateSellerPreferences('user_123', {
 *   addFavoriteCategory: 5
 * })
 * ```
 */

export {
  getRecommendedProducts,
  trackSellerActivity,
  updateSellerPreferences,
} from "./queries"

export type {
  ProductRecommendation,
  RecommendationConfig,
  RecommendationContext,
  RecommendationSource,
  SellerPreferencesData,
  TrendingScoreData,
} from "./types"

export { DEFAULT_RECOMMENDATION_CONFIG } from "./types"
