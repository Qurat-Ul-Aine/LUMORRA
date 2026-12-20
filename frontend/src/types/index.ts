export type KnownCategorySlug =
  | 'women'
  | 'men'
  | 'home-living'
  | 'beauty'
  | 'accessories';

export type CategorySlug = KnownCategorySlug | (string & {});

export interface ProductColor {
  name: string;
  hex?: string;
}

export interface ProductImage {
  url: string;
  alt: string;
  focalPoint?: string;
  colorName?: string;
  mediaType?: 'image' | 'video';
}

export interface ProductQuestion {
  id: string;
  question: string;
  answer: string;
  askedBy: string;
  answeredBy: string;
  createdAt: string;
}

export interface ProductVariant {
  colorName?: string;
  size?: string;
  sku: string;
  price?: number;
  stock: number;
  imageIndex?: number;
}

export type Variant = ProductVariant;

export interface Review {
  id: string;
  productId: string;
  authorName: string;
  avatarUrl?: string;
  city: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  verifiedBuyer: boolean;
  sizePurchased?: string;
  fitFeedback?: 'small' | 'true' | 'large';
  photos?: string[];
  helpfulCount?: number;
}

export interface Seller {
  id: string;
  slug: string;
  name: string;
  city: string;
  tagline: string;
  bio: string;
  verified: boolean;
  verificationBadges: string[];
  trustScore: number;
  rating: number;
  reviewCount: number;
  followers: number;
  responseRate: string;
  dispatchTime: string;
  joinedYear: number;
  bannerUrl: string;
  logoInitials: string;
}

export interface Product {
  id: string;
  slug: string;
  sku?: string;
  title: string;
  brand?: string;
  sellerId?: string;
  category: CategorySlug;
  subCategory?: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  stock: number;
  sizes: string[];
  unavailableSizes?: string[];
  colors: ProductColor[];
  images: ProductImage[];
  variants?: ProductVariant[];
  isTrending?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isDeal?: boolean;
  material?: string;
  care?: string;
  sustainabilityNote?: string;
  fitNote?: string;
  dimensions?: string;
  description: string;
  deliveryDaysByRegion?: Record<string, string>;
  reviews: Review[];
  reviewsLoaded?: boolean;
  qa?: ProductQuestion[];
  isFeatured?: boolean;
  dataSource?: 'api';
}

export interface ProductSuggestion {
  id: string;
  slug: string;
  title: string;
  price: number;
  images: ProductImage[];
}

export interface CatalogCategory {
  id: string;
  name: string;
  slug: CategorySlug;
  parentId?: string;
  image?: string;
  description?: string;
  order?: number;
}

export interface FilterState {
  search?: string;
  category?: CategorySlug | 'all';
  subCategory?: string;
  minPrice?: number;
  maxPrice?: number;
  sizes?: string[];
  colors?: string[];
  sellerIds?: string[];
  minRating?: number;
  verifiedOnly?: boolean;
  dealsOnly?: boolean;
  newOnly?: boolean;
  inStockOnly?: boolean;
  sortBy?: 'featured' | 'newest' | 'best-sellers' | 'price-asc' | 'price-desc' | 'rating';
  collection?: 'trending' | 'new-arrivals' | 'deals' | 'best-sellers' | 'spring-edit';
}

export interface CartItem {
  id: string;
  product: Product;
  size: string;
  color?: ProductColor;
  quantity: number;
  snapshotPrice?: number;
  giftNote?: string;
}

export type PaymentMethod = 'card' | 'paypal' | 'apple-pay' | 'cod' | 'gift-card';

export type OrderTimelineStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'out-for-delivery'
  | 'delivered'
  | 'cancelled';

export interface ShippingAddress {
  id?: string;
  label?: string;
  fullName: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  postalCode: string;
  fullAddress: string;
  isDefault?: boolean;
}

export type Address = ShippingAddress;

export interface Coupon {
  code: string;
  type: 'percent' | 'flat' | 'freeship';
  value: number;
  minSpend?: number;
  expired?: boolean;
  expiredAt?: string;
  description: string;
}

export interface SavedPaymentMethod {
  id: string;
  brand: 'Visa' | 'Mastercard' | 'Amex' | 'PayPal';
  last4: string;
  expiry: string;
  holderName: string;
  isDefault?: boolean;
}

export interface UserNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  category: 'order' | 'offer' | 'wishlist';
}

export interface Order {
  id: string;
  createdAt: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax?: number;
  shippingFee: number;
  giftWrap?: boolean;
  giftWrapFee?: number;
  giftCardApplied?: number;
  orderNote?: string;
  total: number;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  shippingAddress: ShippingAddress;
  billingSameAsShipping?: boolean;
  billingAddress?: ShippingAddress;
  deliveryMethod?: 'standard' | 'express' | 'pickup';
  status: OrderTimelineStatus;
  courier: string;
  trackingNumber: string;
  estimatedDelivery: string;
  email?: string;
  cancelledAt?: string;
}

export type ReturnStatus = 'submitted' | 'under-review' | 'pickup-scheduled' | 'resolved';

export interface ReturnRequest {
  id: string;
  orderId: string;
  productTitle: string;
  items?: string[];
  reason: string;
  details: string;
  resolution: 'refund' | 'exchange';
  refundMethod?: 'original' | 'store-credit';
  returnLabelCode?: string;
  estimatedRefund?: number;
  photos: string[];
  status: ReturnStatus;
  createdAt: string;
}

export interface NotificationPreferences {
  orderUpdates: boolean;
  restockAndPriceDrops: boolean;
  seasonalEdits: boolean;
}

export type LoyaltyTier = 'bronze' | 'silver' | 'gold';

export interface LoyaltyEntry {
  id: string;
  date: string;
  description: string;
  points: number;
  type: 'earn' | 'redeem';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'customer' | 'support' | 'editor' | 'manager' | 'admin';
  city?: string;
  birthday?: string;
  emailVerified?: boolean;
  language?: 'en' | 'fr' | 'es';
  currency?: 'USD' | 'EUR' | 'GBP' | 'CAD';
  loyaltyPoints?: number;
  loyaltyTier?: LoyaltyTier;
  referralCode?: string;
  notificationPrefs?: NotificationPreferences;
}

export type User = UserProfile;

export interface SupportArticle {
  id: string;
  category: 'Orders & Shipping' | 'Returns & Refunds' | 'Sizing & Care' | 'Gift Cards & Loyalty';
  title: string;
  summary: string;
  body: string;
}
