export type ItemType = "goods" | "service";
export type DiscountType = "percentage" | "fixed";
export type VoucherScope = "all" | "goods" | "service" | "specific_items";
export type PaymentMethod = "manual" | "duitku";
export type InvoiceStatus = "unpaid" | "paid" | "cancelled" | "expired";
export type FulfillmentStatus = "waiting_payment" | "in_progress" | "completed";
export type UserRole = "user" | "admin";

export interface CatalogItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  item_type: ItemType;
  base_price: number;
  sale_price: number;
  stock: number | null;
  track_stock: boolean;
  is_active: boolean;
  summary: string;
  description: string;
  estimated_duration: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Voucher {
  id: string;
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  voucher_scope: VoucherScope;
  applicable_item_ids: string[];
  min_order_amount: number;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  is_public: boolean;
  created_at: string;
}

export interface PublicVoucher {
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  voucher_scope: VoucherScope;
  applicable_item_ids: string[];
  min_order_amount: number;
  expires_at: string | null;
}

export interface ManualPaymentAccount {
  id: string;
  label: string;
  account_number: string;
  account_holder: string;
  instructions: string;
}

export interface ThemeColors {
  accent: string;
  accent_hover: string;
  canvas: string;
  surface: string;
  border: string;
  ink: string;
  ink_muted: string;
}

export interface StoreSettings {
  store_name: string;
  store_tagline: string;
  wa_primary_number: string;
  wa_confirmation_number: string;
  wa_confirmation_template: string;
  support_email?: string;
  invoice_expiry_hours: number;
  catalog_page_size?: number;
  manual_payment_accounts: ManualPaymentAccount[];
  duitku_enabled: boolean;
  theme_colors?: ThemeColors;
  duitku_credentials_configured?: boolean;
  duitku_env?: "sandbox" | "production";
}

export interface OrderItemSnapshot {
  id: string;
  order_id: string;
  item_id: string | null;
  item_type: ItemType;
  item_name: string;
  qty: number;
  base_unit_price: number;
  unit_price: number;
  line_total: number;
}

export interface PaymentLog {
  id: string;
  order_id: string;
  idempotency_key: string | null;
  event_type: string;
  actor: string;
  note: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  invoice_number: string;
  access_token: string;
  user_id: string | null;
  customer_name: string;
  customer_whatsapp: string;
  customer_email: string | null;
  customer_notes: string | null;
  payment_method: PaymentMethod;
  payment_gateway_url: string | null;
  payment_gateway_ref: string | null;
  payment_proof_path: string | null;
  payment_proof_url: string | null;
  payment_proof_uploaded_at: string | null;
  payment_proof_uploaded_by: "customer" | "admin" | null;
  voucher_code: string | null;
  subtotal_amount: number;
  item_discount_amount: number;
  voucher_discount_amount: number;
  total_amount: number;
  invoice_status: InvoiceStatus;
  fulfillment_status: FulfillmentStatus;
  expires_at: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItemSnapshot[];
  logs?: PaymentLog[];
}

export interface CartEntry {
  item: CatalogItem;
  qty: number;
}

export interface UserSession {
  id: string;
  email: string;
  full_name: string;
  whatsapp: string;
  role: UserRole;
  auth_provider?: "email" | "google";
}

export interface RegisteredUser {
  id: string;
  email: string;
  full_name: string;
  whatsapp: string;
  role: UserRole;
  password_hash: string;
  auth_provider: "email" | "google";
  created_at: string;
}

export interface AdminUserView {
  id: string;
  email: string;
  full_name: string;
  whatsapp: string;
  role: UserRole;
  auth_provider: "email" | "google";
  has_password: boolean;
  orders_count: number;
  created_at: string;
}

export type ResetRequestStatus = "pending" | "resolved" | "dismissed";

export interface PasswordResetRequest {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  user_whatsapp: string;
  note: string | null;
  status: ResetRequestStatus;
  requested_at: string;
  resolved_at: string | null;
}

export interface VoucherEvaluationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  eligibleSubtotal: number;
  scope: VoucherScope;
  scopeLabel: string;
  message: string;
}
