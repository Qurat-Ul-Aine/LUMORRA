import { CategorySlug, OrderTimelineStatus, PaymentMethod, ShippingAddress } from '@/src/types';

export type AdminRole = 'Super Admin' | 'Manager' | 'Support' | 'Content Editor';

export type AdminPermissionSection =
  | 'overview'
  | 'catalog'
  | 'sales'
  | 'customers'
  | 'marketing'
  | 'content'
  | 'finance'
  | 'settings';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatarInitials: string;
  lastLogin: string;
  status: 'Active' | 'Invited' | 'Deactivated';
  twoFactorEnabled?: boolean;
  department?: string;
}

export type AdminProductStatus = 'active' | 'draft' | 'archived';

export interface AdminProductImage {
  id: string;
  url: string;
  alt: string;
  isCover?: boolean;
}

export interface AdminVariantOption {
  name: string; // e.g. 'Size', 'Color', 'Finish'
  values: string[];
}

export interface AdminProductVariant {
  id: string;
  title: string; // e.g. 'M / Sage Olive'
  options: Record<string, string>;
  sku: string;
  price: number;
  stock: number;
}

export interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  descriptionHtml: string;
  brand: string;
  category: CategorySlug;
  subCategory: string;
  collections: string[];
  tags: string[];
  price: number;
  compareAtPrice?: number;
  costPerItem?: number;
  sku: string;
  barcode?: string;
  stock: number;
  lowStockThreshold: number;
  weightKg?: number;
  dimensionsCm?: string;
  images: AdminProductImage[];
  variantOptions: AdminVariantOption[];
  variants: AdminProductVariant[];
  seoTitle: string;
  seoDescription: string;
  status: AdminProductStatus;
  flags: {
    featured: boolean;
    newArrival: boolean;
    flashSale: boolean;
  };
  updatedAt: string;
}

export interface AdminCategoryNode {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  imageUrl?: string;
  description?: string;
  active?: boolean;
  seoTitle: string;
  seoDescription: string;
  productCount: number;
  order: number;
}

export interface CollectionRule {
  id: string;
  field: 'tag' | 'category' | 'price' | 'brand';
  operator: 'equals' | 'contains' | 'lt' | 'gt';
  value: string;
}

export interface AdminCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  mode: 'manual' | 'automated';
  productIds: string[];
  matchAllRules: boolean;
  rules: CollectionRule[];
  updatedAt: string;
}

export interface StockAdjustmentLog {
  id: string;
  productId: string;
  productTitle: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  previousStock: number;
  delta: number;
  newStock: number;
  reason: string;
  note?: string;
  actor: string;
  createdAt: string;
}

export type AdminOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Out for delivery'
  | 'Delivered'
  | 'Cancelled';

export type AdminPaymentStatus = 'Paid' | 'Pending' | 'Refunded' | 'Partially Refunded';
export type AdminFulfillmentStatus = 'Unfulfilled' | 'Packed' | 'In Transit' | 'Delivered' | 'Cancelled';

export interface AdminOrderLineItem {
  id: string;
  productId: string;
  title: string;
  sku: string;
  variantLabel: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrderEvent {
  id: string;
  title: string;
  detail?: string;
  actor: string;
  createdAt: string;
  type: 'status' | 'payment' | 'note' | 'shipping' | 'system';
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: string;
  items: AdminOrderLineItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  refundedAmount: number;
  status: AdminOrderStatus;
  storefrontStatus?: OrderTimelineStatus;
  paymentStatus: AdminPaymentStatus;
  fulfillmentStatus: AdminFulfillmentStatus;
  paymentMethod: PaymentMethod;
  cardLast4?: string;
  shippingAddress: ShippingAddress;
  billingAddress: ShippingAddress;
  carrier?: string;
  trackingNumber?: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskReason?: string;
  internalNotes: string[];
  timeline: AdminOrderEvent[];
}

export type AdminDraftOrderStatus = 'Open' | 'Invoice Sent' | 'Completed' | 'Cancelled';

export interface AdminDraftOrder {
  id: string;
  draftNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  items: AdminOrderLineItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  status: AdminDraftOrderStatus;
  note?: string;
  createdAt: string;
  convertedOrderId?: string;
}

export interface AbandonedCheckout {
  id: string;
  customerName: string;
  customerEmail: string;
  itemsSummary: string;
  itemCount: number;
  cartValue: number;
  abandonedAt: string;
  recoveryEmailSentAt?: string;
  status: 'Not Sent' | 'Sent' | 'Recovered';
}


export interface AdminBanner {
  id: string;
  title: string;
  subtitle: string;
  placement: 'Hero' | 'Promo Strip' | 'Announcement Bar';
  ctaLabel: string;
  ctaUrl: string;
  active: boolean;
  updatedAt: string;
}

export interface AdminModerationReview {
  id: string;
  productId: string;
  productTitle: string;
  authorName: string;
  city: string;
  rating: number;
  title: string;
  comment: string;
  photos?: string[];
  createdAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  publicReply?: string;
  featured?: boolean;
  reported?: boolean;
}

export interface AdminProductQuestion {
  id: string;
  productId: string;
  productTitle: string;
  askedBy: string;
  question: string;
  answer: string;
  status: 'Pending' | 'Published' | 'Hidden';
  createdAt: string;
}

export type SupportTicketStatus = 'Open' | 'Pending' | 'Resolved' | 'Closed';
export type SupportTicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export interface SupportTicketMessage {
  id: string;
  senderName: string;
  senderType: 'customer' | 'staff';
  isInternal?: boolean;
  body: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  customerName: string;
  customerEmail: string;
  orderId?: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  assignee: string;
  createdAt: string;
  updatedAt: string;
  messages: SupportTicketMessage[];
}

export interface AdminReturnRecord {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  productTitle: string;
  sku: string;
  quantity: number;
  reason: string;
  details: string;
  resolution: 'refund' | 'exchange';
  refundMethod: 'original' | 'store-credit';
  estimatedRefund: number;
  restockItem: boolean;
  returnLabelCode?: string;
  carrier?: string;
  photos: string[];
  status: 'submitted' | 'under-review' | 'approved' | 'pickup-scheduled' | 'rejected' | 'resolved';
  decisionMessage?: string;
  timeline: { id: string; title: string; detail?: string; actor: string; createdAt: string }[];
  createdAt: string;
}

export type CustomerSegment = 'New' | 'Returning' | 'VIP' | 'At-risk' | 'Subscribed';

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  ordersCount: number;
  totalSpent: number;
  loyaltyTier: 'Bronze' | 'Silver' | 'Gold';
  loyaltyPoints: number;
  storeCredit: number;
  lastOrderAt: string;
  acceptsMarketing: boolean;
  segment: CustomerSegment;
  tags: string[];
  notes: string[];
  blocked: boolean;
  anonymized?: boolean;
  addresses: {
    id: string;
    label: string;
    fullAddress: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefault?: boolean;
  }[];
  timeline: { id: string; title: string; detail?: string; createdAt: string }[];
}

export interface LoyaltySettingsConfig {
  pointsPerDollar: number;
  pointsPerDollarRedeem: number;
  silverThreshold: number;
  goldThreshold: number;
  birthdayBonusPoints: number;
}

export interface CustomerGroup {
  id: string;
  name: string;
  description: string;
  criteria: string;
  memberCount: number;
}

export interface AdminCoupon {
  id: string;
  code: string;
  type: 'percent' | 'flat' | 'freeship' | 'bxgy';
  value: number;
  buyQty?: number;
  getQty?: number;
  minSpend: number;
  usageCount: number;
  usageLimit?: number;
  perCustomerLimit?: number;
  appliesTo: 'all' | 'collections' | 'products' | 'customers';
  appliesTarget?: string;
  startDate: string;
  expiresAt: string;
  active: boolean;
  isAutomatic?: boolean;
}

export interface FlashSaleConfig {
  id: string;
  title: string;
  discountPercent: number;
  startAt: string;
  endAt: string;
  productIds: string[];
  active: boolean;
}

export interface HomepageSectionItem {
  id:
    | 'announcement'
    | 'hero'
    | 'categories'
    | 'promo-banner'
    | 'featured'
    | 'new-arrivals'
    | 'newsletter'
    | 'trust-row';
  label: string;
  visible: boolean;
}

export interface HomepageContentConfig {
  announcementMessages: string[];
  hero: {
    eyebrow: string;
    headlineLine1: string;
    headlineLine2Italic: string;
    subtitle: string;
    ctaLabel: string;
    ctaUrl: string;
    imageUrl: string;
    showFloatingCards: boolean;
    floatingProductIds: string[];
  };
  categoryTiles: { id: string; title: string; subtitle: string; imageUrl: string }[];
  promoBanner: {
    eyebrow: string;
    title: string;
    text: string;
    buttonLabel: string;
    buttonUrl: string;
    imageUrl: string;
    countdownEnd: string;
  };
  featuredProductIds: string[];
  newArrivalsRule: 'latest' | 'tagged-new' | 'manual';
  newsletter: {
    title: string;
    subtitle: string;
    buttonLabel: string;
  };
  trustRow: { id: string; title: string; subtitle: string }[];
  sectionsOrder: HomepageSectionItem[];
  status: 'published' | 'scheduled';
  scheduledFor?: string;
  updatedAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  source: 'Footer' | 'Popup' | 'Checkout';
  subscribedAt: string;
  status: 'Subscribed' | 'Unsubscribed';
}

export interface EmailCampaign {
  id: string;
  name: string;
  template: 'New Arrivals' | 'Flash Sale' | 'Editorial Lookbook';
  subject: string;
  previewText: string;
  bodyHtml: string;
  segment: 'All Subscribers' | 'VIP' | 'At-risk';
  status: 'Draft' | 'Scheduled' | 'Sent';
  scheduledAt?: string;
  sentCount?: number;
}

export interface AdminPopupRule {
  id: string;
  name: string;
  type: 'Exit Intent' | 'Welcome Offer' | 'Announcement';
  headline: string;
  offerText: string;
  couponCode: string;
  trigger: string;
  audience: string;
  active: boolean;
}

export interface SeoRedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  hits: number;
  createdAt: string;
}

export interface SeoDefaultsConfig {
  titleSuffix: string;
  defaultMetaDescription: string;
  sitemapUrlCount: number;
  sitemapLastGenerated: string;
}

export interface CmsPageVersion {
  id: string;
  savedAt: string;
  author: string;
  contentHtml: string;
}

export interface CmsPageRecord {
  id: string;
  slug: string;
  title: string;
  status?: 'Published' | 'Draft';
  excerpt?: string;
  contentHtml: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
  versions: CmsPageVersion[];
}

export interface FaqItem {
  id: string;
  category: 'Orders & Shipping' | 'Returns' | 'Sizing & Care' | 'Loyalty';
  question: string;
  answer: string;
  order: number;
}

export interface BlogPostRecord {
  id: string;
  title: string;
  slug: string;
  category: string;
  coverImage: string;
  excerpt: string;
  contentHtml: string;
  seoTitle: string;
  seoDescription: string;
  status: 'Published' | 'Draft' | 'Scheduled';
  publishDate: string;
}

export interface NavMenuItem {
  id: string;
  label: string;
  url: string;
  parentId?: string | null;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  alt?: string;
  folder: 'Hero & Editorial' | 'Products' | 'Banners' | 'Blog';
  dimensions: string;
  sizeKb: number;
  format: 'WebP' | 'JPEG' | 'PNG';
  optimizedSavingsPct: number;
  usedIn: string[];
  uploadedAt: string;
}

export interface FinanceTransaction {
  id: string;
  orderNumber: string;
  customerName: string;
  type: 'Charge' | 'Refund' | 'Payout';
  method: 'Card' | 'PayPal' | 'Apple Pay' | 'COD' | 'Store Credit';
  amount: number;
  fee: number;
  net: number;
  status: 'Succeeded' | 'Pending' | 'Refunded';
  createdAt: string;
}

export interface PaymentGatewaySetting {
  id: 'card' | 'paypal' | 'apple-pay' | 'cod';
  name: string;
  enabled: boolean;
  feeLabel: string;
  captureMode: 'Automatic' | 'Manual';
  instructions: string;
  maxOrderAmount?: number;
}

export interface GiftCardRecord {
  id: string;
  code: string;
  recipientEmail: string;
  initialBalance: number;
  remainingBalance: number;
  expiresAt: string;
  active: boolean;
  issuedAt: string;
}

export interface TaxRateRule {
  id: string;
  country: string;
  region: string;
  ratePct: number;
  enabled: boolean;
}

export interface AdminNotificationItem {
  id: string;
  title: string;
  description: string;
  category: 'stock' | 'order' | 'return' | 'review';
  createdAt: string;
  read: boolean;
  to: string;
}

export type DateRangePreset = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface DashboardMetrics {
  kpis: {
    revenue: { value: number; changePct: number; sparkline: number[] };
    orders: { value: number; changePct: number; sparkline: number[] };
    aov: { value: number; changePct: number; sparkline: number[] };
    conversionRate: { value: number; changePct: number; sparkline: number[] };
    newCustomers: { value: number; changePct: number; sparkline: number[] };
    refunds: { value: number; changePct: number; sparkline: number[] };
  };
  salesOverTime: { label: string; current: number; previous: number }[];
  ordersByStatus: { name: string; value: number; color: string }[];
  revenueByCategory: { category: string; revenue: number }[];
  trafficSources: { source: string; sessions: number; conversionPct: number; sharePct: number }[];
  topProducts: { id: string; title: string; imageUrl: string; units: number; revenue: number; stock: number }[];
  activityFeed: { id: string; message: string; actor: string; time: string }[];
}

export interface ShippingRateRule {
  id: string;
  name: string;
  basis: 'weight' | 'price';
  minVal: number;
  maxVal: number;
  fee: number;
  estimatedDays: string;
  carrier: string;
}

export interface ShippingZone {
  id: string;
  name: string;
  countries: string[];
  rates: ShippingRateRule[];
}

export interface CarrierConfig {
  id: string;
  name: string;
  code: string;
  trackingUrlTemplate: string;
  estimatedWindow: string;
  enabled: boolean;
}

export interface PickupLocation {
  id: string;
  name: string;
  address: string;
  hours: string;
  prepTime: string;
  enabled: boolean;
}

export interface PackingSlipTemplate {
  headerNote: string;
  footerNote: string;
  showSku: boolean;
  showBarcode: boolean;
  showPrices: boolean;
}

export interface ShippingSettingsConfig {
  freeShippingThreshold: number;
  standardShippingFee: number;
  expressShippingFee: number;
  zones: ShippingZone[];
  carriers: CarrierConfig[];
  pickupLocations: PickupLocation[];
  packingSlip: PackingSlipTemplate;
}

export type EmailTemplateKey =
  | 'order-confirmation'
  | 'order-shipped'
  | 'refund-issued'
  | 'welcome'
  | 'abandoned-cart';

export interface EmailTemplateConfig {
  key: EmailTemplateKey;
  label: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  footerText: string;
  enabled: boolean;
  updatedAt: string;
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';
export type RolePermissionMatrix = Record<
  AdminRole,
  Record<AdminPermissionSection, Record<PermissionAction, boolean>>
>;

export interface StaffLoginHistoryItem {
  id: string;
  userId: string;
  userName: string;
  email: string;
  role: AdminRole;
  ipAddress: string;
  device: string;
  location: string;
  timestamp: string;
  status: 'Success' | '2FA Verified' | 'Blocked';
}

export interface ActivityAuditLogItem {
  id: string;
  module: 'product' | 'order' | 'settings' | 'staff' | 'coupon' | 'content';
  action: string;
  targetLabel: string;
  actor: string;
  timestamp: string;
  changes: { field: string; before: string; after: string }[];
}

export interface AdminApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  secretPreview: string;
  scopes: string[];
  createdAt: string;
  lastUsed: string;
  active: boolean;
}

export interface SellerApplication {
  id: string;
  studioName: string;
  applicantName: string;
  email: string;
  category: string;
  city: string;
  taxId: string;
  portfolioUrl: string;
  documentStatus: 'Verified' | 'Pending Review' | 'Incomplete';
  notes: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedAt: string;
}

export interface MarketplaceSellerRecord {
  id: string;
  name: string;
  slug: string;
  city: string;
  commissionPct: number;
  totalOrders: number;
  grossRevenue: number;
  rating: number;
  status: 'Active' | 'Paused';
}

export interface SellerPayoutRequest {
  id: string;
  sellerId: string;
  sellerName: string;
  amount: number;
  ordersCount: number;
  requestedAt: string;
  status: 'Pending' | 'Approved' | 'Paid';
}

export interface FullStoreSettingsConfig {
  brandName: string;
  logoUrl: string;
  faviconUrl: string;
  supportEmail: string;
  supportPhone: string;
  storeAddress: string;
  defaultCurrency: 'USD' | 'EUR' | 'GBP' | 'CAD';
  locale: string;
  orderIdFormat: string;
  timezone: string;
  weightUnit: 'kg' | 'lb';
  dimensionUnit: 'cm' | 'in';
  guestCheckoutEnabled: boolean;
  requiredCheckoutFields: {
    phone: boolean;
    company: boolean;
    billingAddress: boolean;
  };
  taxRatePercent: number;
  enableCod: boolean;
  enableGiftWrap: boolean;
  giftWrapFee: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  marketplaceEnabled: boolean;
  defaultCommissionPct: number;
  notifications: {
    newOrderEmail: boolean;
    lowStockAlert: boolean;
    highRiskOrderAlert: boolean;
    dailySummaryDigest: boolean;
  };
  legalLinks: {
    privacyUrl: string;
    termsUrl: string;
    returnsUrl: string;
    cookiesUrl: string;
  };
}

export interface DetailedReportData {
  summary: {
    grossSales: number;
    discounts: number;
    netSales: number;
    shippingCollected: number;
    taxesCollected: number;
    refundsTotal: number;
    ordersCount: number;
    aov: number;
    conversionPct: number;
    returnsRatePct: number;
    inventoryRetailValue: number;
    inventoryCostValue: number;
  };
  salesTimeline: { label: string; gross: number; net: number; orders: number }[];
  productPerformance: {
    id: string;
    title: string;
    sku: string;
    category: string;
    unitsSold: number;
    revenue: number;
    marginPct: number;
    stockOnHand: number;
    inventoryCost: number;
    inventoryRetail: number;
  }[];
  customerMetrics: {
    newCustomers: number;
    returningCustomers: number;
    repeatPurchaseRatePct: number;
    avgLtv: number;
    cohortRetention: {
      cohort: string;
      size: number;
      m0: number;
      m1: number;
      m2: number;
      m3: number;
      m4: number;
    }[];
  };
  trafficSources: { source: string; sessions: number; conversionPct: number; revenue: number; sharePct: number }[];
  couponPerformance: {
    code: string;
    type: string;
    redemptions: number;
    discountGiven: number;
    attributedRevenue: number;
  }[];
  returnsByCategory: { category: string; returnRatePct: number; returnedUnits: number; topReason: string }[];
  taxesByRegion: { region: string; ratePct: number; taxableSales: number; taxCollected: number }[];
}

