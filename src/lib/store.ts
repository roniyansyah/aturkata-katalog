import fs from "fs";
import crypto from "crypto";
import type {
  CatalogItem,
  FulfillmentStatus,
  InvoiceStatus,
  Order,
  OrderItemSnapshot,
  PasswordResetRequest,
  PaymentMethod,
  RegisteredUser,
  ResetRequestStatus,
  StoreSettings,
  UserSession,
  Voucher,
} from "@/types/catalog";
import { evaluateVoucher } from "@/lib/voucher-engine";
import { normalizeWhatsappNumber, slugify } from "@/lib/format";
import { getDuitkuConfigStatus } from "@/lib/payments/duitku";

interface DatabaseState {
  items: CatalogItem[];
  vouchers: Voucher[];
  orders: Order[];
  settings: StoreSettings;
  users: RegisteredUser[];
  password_reset_requests: PasswordResetRequest[];
}

const DB_FILE_PATH = "/tmp/aturkata-katalog-db-v1.json";

function createSeedState(): DatabaseState {
  const now = new Date();
  const isoNow = now.toISOString();
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const hoursAhead = (h: number) =>
    new Date(now.getTime() + h * 3600 * 1000).toISOString();
  const daysAhead = (d: number) =>
    new Date(now.getTime() + d * 86400 * 1000).toISOString();

  const items: CatalogItem[] = [
    {
      id: "item-ui-kit-01",
      slug: "editorial-ui-design-system-figma",
      name: "Editorial UI Design System (Figma + Token)",
      category: "Template Digital",
      item_type: "goods",
      base_price: 450000,
      sale_price: 299000,
      stock: 48,
      track_stock: true,
      is_active: true,
      summary:
        "Paket 120+ komponen Figma siap pakai dengan sistem tipografi editorial, grid responsif, dan design token Tailwind.",
      description:
        "Dirancang khusus untuk desainer produk dan developer freelance yang ingin mempercepat pembuatan landing page, katalog, dan dashboard klien. Sudah termasuk file Figma terstruktur, panduan tipografi 2+1, varian terang & gelap, serta token JSON siap ekspor.",
      estimated_duration: null,
      image_url: "/images/item-ui-kit.jpg",
      created_at: hoursAgo(240),
      updated_at: isoNow,
    },
    {
      id: "item-brand-kit-02",
      slug: "paket-cetak-stationery-identitas-brand",
      name: "Paket Stationery & Kartu Nama Cetak Premium",
      category: "Produk Fisik",
      item_type: "goods",
      base_price: 380000,
      sale_price: 325000,
      stock: 14,
      track_stock: true,
      is_active: true,
      summary:
        "100 lembar kartu nama kertas katun 350gsm cetak emboss beserta kop surat A4 dan amplop khusus bisnis.",
      description:
        "Produk fisik siap kirim ke seluruh Indonesia. Menggunakan kertas impor bernuansa archival warm off-white 350gsm dengan finishing deboss rapi. Cocok untuk studio kreatif, konsultan, maupun personal branding profesional.",
      estimated_duration: null,
      image_url: "/images/item-brand-identity.jpg",
      created_at: hoursAgo(200),
      updated_at: isoNow,
    },
    {
      id: "item-web-dev-03",
      slug: "jasa-pembuatan-landing-page-nextjs",
      name: "Jasa Pembuatan Landing Page & Katalog Next.js",
      category: "Pengembangan Web",
      item_type: "service",
      base_price: 3500000,
      sale_price: 2750000,
      stock: null,
      track_stock: false,
      is_active: true,
      summary:
        "Pengembangan website profil atau katalog custom berbasis Next.js + Tailwind dengan skor performa tinggi.",
      description:
        "Layanan pengerjaan penuh mulai dari perancangan struktur halaman, implementasi responsif mobile-first, integrasi formulir WhatsApp/database, hingga deploy ke Vercel dan domain pribadi Anda. Termasuk 2x sesi revisi desain dan panduan pengelolaan konten.",
      estimated_duration: "5–7 hari kerja",
      image_url: "/images/item-web-dev.jpg",
      created_at: hoursAgo(180),
      updated_at: isoNow,
    },
    {
      id: "item-copy-04",
      slug: "jasa-penulisan-copywriting-brand-landing",
      name: "Jasa Copywriting Website & Brand Narrative",
      category: "Penulisan & Konten",
      item_type: "service",
      base_price: 1200000,
      sale_price: 890000,
      stock: null,
      track_stock: false,
      is_active: true,
      summary:
        "Penulisan naskah persuasif untuk halaman utama, profil brand, serta 5 deskripsi produk unggulan.",
      description:
        "Disusun berdasarkan riset audiens dan tone-of-voice bisnis Anda agar pesan terasa jelas, terpercaya, dan mendorong konversi. Anda menerima dokumen naskah lengkap beserta rekomendasi struktur heading dan microcopy tombol.",
      estimated_duration: "3–4 hari kerja",
      image_url: "/images/item-copywriting.jpg",
      created_at: hoursAgo(160),
      updated_at: isoNow,
    },
    {
      id: "item-handbook-05",
      slug: "playbook-freelancer-proposal-pricing",
      name: "Playbook Proposal & Strategi Pricing Freelancer (PDF)",
      category: "E-Book & Panduan",
      item_type: "goods",
      base_price: 220000,
      sale_price: 149000,
      stock: 85,
      track_stock: true,
      is_active: true,
      summary:
        "Panduan praktis 90 halaman + 6 template proposal proyek Notion & Google Docs yang siap dikirim ke klien.",
      description:
        "Berisi kerangka penawaran harga proyek berbasis nilai, contoh klausul termin pembayaran 50/50, skrip negosiasi WhatsApp, serta kalkulator estimasi jam kerja. Langsung dapat diunduh setelah pembayaran terverifikasi.",
      estimated_duration: null,
      image_url: null,
      created_at: hoursAgo(140),
      updated_at: isoNow,
    },
    {
      id: "item-audit-ux-06",
      slug: "jasa-audit-ui-ux-konversi-website",
      name: "Jasa Audit UI/UX & Optimasi Konversi",
      category: "Konsultasi Desain",
      item_type: "service",
      base_price: 1500000,
      sale_price: 1150000,
      stock: null,
      track_stock: false,
      is_active: true,
      summary:
        "Evaluasi menyeluruh alur pengguna, keterbacaan, dan hambatan checkout beserta laporan perbaikan terprioritas.",
      description:
        "Kami meninjau hingga 6 halaman utama situs atau aplikasi Anda dari perspektif mobile dan desktop, menghasilkan video walkthrough 20 menit dan dokumen rekomendasi perbaikan visual serta copywriting yang langsung bisa dieksekusi tim developer.",
      estimated_duration: "2–3 hari kerja",
      image_url: null,
      created_at: hoursAgo(120),
      updated_at: isoNow,
    },
    {
      id: "item-merch-notebook-07",
      slug: "notebook-hardcover-grid-atelier",
      name: "Notebook Hardcover Dot-Grid A5 Edisi Terbatas",
      category: "Produk Fisik",
      item_type: "goods",
      base_price: 175000,
      sale_price: 175000,
      stock: 0,
      track_stock: true,
      is_active: true,
      summary:
        "Buku catatan sketsa wireframing 160 halaman kertas 120gsm bebas tembus tinta dengan sampul linen.",
      description:
        "Dirancang untuk sketsa antarmuka dan catatan rapat klien. Saat ini stok sedang habis dan akan restock minggu depan.",
      estimated_duration: null,
      image_url: null,
      created_at: hoursAgo(100),
      updated_at: isoNow,
    },
  ];

  const vouchers: Voucher[] = [
    {
      id: "vch-all-10",
      code: "HEMAT10",
      discount_type: "percentage",
      discount_value: 10,
      voucher_scope: "all",
      applicable_item_ids: [],
      min_order_amount: 150000,
      usage_limit: 100,
      used_count: 14,
      expires_at: daysAhead(90),
      is_active: true,
      created_at: hoursAgo(200),
    },
    {
      id: "vch-goods-15",
      code: "BARANG15",
      discount_type: "percentage",
      discount_value: 15,
      voucher_scope: "goods",
      applicable_item_ids: [],
      min_order_amount: 100000,
      usage_limit: 50,
      used_count: 6,
      expires_at: daysAhead(60),
      is_active: true,
      created_at: hoursAgo(180),
    },
    {
      id: "vch-service-250",
      code: "JASA250",
      discount_type: "fixed",
      discount_value: 250000,
      voucher_scope: "service",
      applicable_item_ids: [],
      min_order_amount: 800000,
      usage_limit: 30,
      used_count: 4,
      expires_at: daysAhead(45),
      is_active: true,
      created_at: hoursAgo(150),
    },
    {
      id: "vch-specific-ui",
      code: "UIKIT50",
      discount_type: "fixed",
      discount_value: 50000,
      voucher_scope: "specific_items",
      applicable_item_ids: ["item-ui-kit-01", "item-handbook-05"],
      min_order_amount: 100000,
      usage_limit: 40,
      used_count: 3,
      expires_at: daysAhead(30),
      is_active: true,
      created_at: hoursAgo(100),
    },
  ];

  const settings: StoreSettings = {
    store_name: "Katalog Aturkata",
    store_tagline:
      "Katalog produk digital, perlengkapan studio, dan layanan jasa kreatif freelancer.",
    wa_primary_number: "6281234567890",
    wa_confirmation_number: "6281298765432",
    wa_confirmation_template:
      "Halo Admin AturKata, saya ingin konfirmasi pembayaran:\n\n• No. Invoice: {{invoice_number}}\n• Nama: {{customer_name}}\n• Item: {{items_summary}}\n• Total Tagihan: {{total_amount}}\n• Status Bukti: {{proof_status}}\n\nMohon bantuannya untuk verifikasi ya, terima kasih!",
    invoice_expiry_hours: 24,
    manual_payment_accounts: [
      {
        id: "acc-bca",
        label: "Bank BCA",
        account_number: "5480192831",
        account_holder: "Roniyansyah / AturKata Studio",
        instructions:
          "Transfer tepat sesuai nominal total tagihan agar verifikasi lebih cepat.",
      },
      {
        id: "acc-mandiri",
        label: "Bank Mandiri",
        account_number: "1370019283746",
        account_holder: "Roniyansyah",
        instructions:
          "Cantumkan nomor invoice pada kolom berita transfer bila tersedia.",
      },
      {
        id: "acc-qris",
        label: "QRIS / E-Wallet (GoPay & OVO)",
        account_number: "081234567890",
        account_holder: "AturKata Digital",
        instructions:
          "Unggah tangkapan layar bukti berhasil di halaman invoice setelah transfer.",
      },
    ],
    duitku_enabled: false,
  };

  const orders: Order[] = [
    {
      id: "ord-001",
      invoice_number: "INV-20261210-4821",
      access_token: "tk-demo-paid-4821",
      user_id: "user-client-01",
      customer_name: "Nadia Kusuma",
      customer_whatsapp: "6281344556677",
      customer_email: "nadia@kreatiflokal.id",
      customer_notes: "Mohon invoice PDF sekalian untuk klaim kantor.",
      payment_method: "manual",
      payment_gateway_url: null,
      payment_gateway_ref: null,
      payment_proof_path: "demo-proof-1",
      payment_proof_url: "/images/item-brand-identity.jpg",
      payment_proof_uploaded_at: hoursAgo(30),
      payment_proof_uploaded_by: "customer",
      voucher_code: "JASA250",
      subtotal_amount: 3500000,
      item_discount_amount: 750000,
      voucher_discount_amount: 250000,
      total_amount: 2500000,
      invoice_status: "paid",
      fulfillment_status: "in_progress",
      expires_at: hoursAgo(8),
      paid_at: hoursAgo(28),
      created_at: hoursAgo(32),
      updated_at: hoursAgo(28),
      items: [
        {
          id: "oi-001",
          order_id: "ord-001",
          item_id: "item-web-dev-03",
          item_type: "service",
          item_name: "Jasa Pembuatan Landing Page & Katalog Next.js",
          qty: 1,
          base_unit_price: 3500000,
          unit_price: 2750000,
          line_total: 2750000,
        },
      ],
      logs: [
        {
          id: "log-001",
          order_id: "ord-001",
          idempotency_key: "init-ord-001",
          event_type: "order_created",
          actor: "customer",
          note: "Pesanan dibuat melalui checkout manual.",
          created_at: hoursAgo(32),
        },
        {
          id: "log-002",
          order_id: "ord-001",
          idempotency_key: "proof-ord-001",
          event_type: "proof_uploaded",
          actor: "customer",
          note: "Pembeli mengunggah bukti transfer BCA.",
          created_at: hoursAgo(30),
        },
        {
          id: "log-003",
          order_id: "ord-001",
          idempotency_key: "paid-ord-001",
          event_type: "marked_paid",
          actor: "admin:owner",
          note: "Mutasi masuk terkonfirmasi oleh admin.",
          created_at: hoursAgo(28),
        },
      ],
    },
    {
      id: "ord-002",
      invoice_number: "INV-20261211-9104",
      access_token: "tk-demo-paid-9104",
      user_id: null,
      customer_name: "Bima Pratama",
      customer_whatsapp: "6285611223344",
      customer_email: "bima@studioarsip.com",
      customer_notes: "Kirim link Figma ke email di atas ya.",
      payment_method: "manual",
      payment_gateway_url: null,
      payment_gateway_ref: null,
      payment_proof_path: null,
      payment_proof_url: null,
      payment_proof_uploaded_at: hoursAgo(12),
      payment_proof_uploaded_by: "admin",
      voucher_code: "BARANG15",
      subtotal_amount: 670000,
      item_discount_amount: 222000,
      voucher_discount_amount: 67200,
      total_amount: 380800,
      invoice_status: "paid",
      fulfillment_status: "completed",
      expires_at: hoursAhead(10),
      paid_at: hoursAgo(12),
      created_at: hoursAgo(14),
      updated_at: hoursAgo(10),
      items: [
        {
          id: "oi-002a",
          order_id: "ord-002",
          item_id: "item-ui-kit-01",
          item_type: "goods",
          item_name: "Editorial UI Design System (Figma + Token)",
          qty: 1,
          base_unit_price: 450000,
          unit_price: 299000,
          line_total: 299000,
        },
        {
          id: "oi-002b",
          order_id: "ord-002",
          item_id: "item-handbook-05",
          item_type: "goods",
          item_name: "Playbook Proposal & Strategi Pricing Freelancer (PDF)",
          qty: 1,
          base_unit_price: 220000,
          unit_price: 149000,
          line_total: 149000,
        },
      ],
      logs: [
        {
          id: "log-004",
          order_id: "ord-002",
          idempotency_key: "init-ord-002",
          event_type: "order_created",
          actor: "customer",
          note: "Pesanan guest checkout dengan voucher BARANG15.",
          created_at: hoursAgo(14),
        },
        {
          id: "log-005",
          order_id: "ord-002",
          idempotency_key: "paid-ord-002",
          event_type: "marked_paid",
          actor: "admin:owner",
          note: "Pembayaran terverifikasi via WhatsApp.",
          created_at: hoursAgo(12),
        },
      ],
    },
    {
      id: "ord-003",
      invoice_number: "INV-20261212-7731",
      access_token: "tk-demo-unpaid-7731",
      user_id: "user-client-01",
      customer_name: "Raka Wijaya",
      customer_whatsapp: "6281977889900",
      customer_email: "raka@wijayacraft.id",
      customer_notes: "Tone copywriting santai tapi tetap profesional.",
      payment_method: "manual",
      payment_gateway_url: null,
      payment_gateway_ref: null,
      payment_proof_path: "demo-proof-3",
      payment_proof_url: "/images/item-copywriting.jpg",
      payment_proof_uploaded_at: hoursAgo(1),
      payment_proof_uploaded_by: "customer",
      voucher_code: "HEMAT10",
      subtotal_amount: 1200000,
      item_discount_amount: 310000,
      voucher_discount_amount: 89000,
      total_amount: 801000,
      invoice_status: "unpaid",
      fulfillment_status: "waiting_payment",
      expires_at: hoursAhead(22),
      paid_at: null,
      created_at: hoursAgo(2),
      updated_at: hoursAgo(1),
      items: [
        {
          id: "oi-003",
          order_id: "ord-003",
          item_id: "item-copy-04",
          item_type: "service",
          item_name: "Jasa Copywriting Website & Brand Narrative",
          qty: 1,
          base_unit_price: 1200000,
          unit_price: 890000,
          line_total: 890000,
        },
      ],
      logs: [
        {
          id: "log-006",
          order_id: "ord-003",
          idempotency_key: "init-ord-003",
          event_type: "order_created",
          actor: "customer",
          note: "Menunggu verifikasi pembayaran.",
          created_at: hoursAgo(2),
        },
        {
          id: "log-007",
          order_id: "ord-003",
          idempotency_key: "proof-ord-003",
          event_type: "proof_uploaded",
          actor: "customer",
          note: "Bukti transfer diunggah oleh pembeli.",
          created_at: hoursAgo(1),
        },
      ],
    },
  ];

  const users: RegisteredUser[] = [
    {
      id: "admin-owner-01",
      email: "admin@aturkata.my.id",
      full_name: "Roniyansyah (Admin)",
      whatsapp: "6281234567890",
      role: "admin",
      password_hash: hashPassword("admin123"),
      auth_provider: "email",
      created_at: hoursAgo(240),
    },
    {
      id: "user-client-01",
      email: "nadia@kreatiflokal.id",
      full_name: "Nadia Kusuma",
      whatsapp: "6281344556677",
      role: "user",
      password_hash: hashPassword("nadia123"),
      auth_provider: "email",
      created_at: hoursAgo(120),
    },
  ];

  const password_reset_requests: PasswordResetRequest[] = [];

  return { items, vouchers, orders, settings, users, password_reset_requests };
}

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(`aturkata:${password}`).digest("hex");
}

declare global {
  var __aturkataStore: DatabaseState | undefined;
}

function loadState(): DatabaseState {
  if (globalThis.__aturkataStore) {
    return globalThis.__aturkataStore;
  }

  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.items) && parsed.settings) {
        if (!Array.isArray(parsed.users)) {
          parsed.users = createSeedState().users;
        }
        if (!Array.isArray(parsed.password_reset_requests)) {
          parsed.password_reset_requests = [];
        }
        globalThis.__aturkataStore = parsed;
        return parsed;
      }
    }
  } catch (err) {
    console.warn("[Store] Failed to load persisted JSON, using seed:", err);
  }

  const seeded = createSeedState();
  globalThis.__aturkataStore = seeded;
  persistState(seeded);
  return seeded;
}

function persistState(state: DatabaseState): void {
  globalThis.__aturkataStore = state;
  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(state), "utf-8");
  } catch (err) {
    console.warn("[Store] Could not write state file:", err);
  }
}

function expireStaleUnpaidOrders(state: DatabaseState): void {
  const nowMs = Date.now();
  let changed = false;

  for (const order of state.orders) {
    if (
      order.invoice_status === "unpaid" &&
      new Date(order.expires_at).getTime() < nowMs
    ) {
      order.invoice_status = "expired";
      order.updated_at = new Date().toISOString();
      restoreOrderStock(state, order);
      order.logs = order.logs || [];
      order.logs.push({
        id: crypto.randomUUID(),
        order_id: order.id,
        idempotency_key: `expire-${order.id}`,
        event_type: "auto_expired",
        actor: "system",
        note: "Tagihan melewati batas waktu pembayaran, stok dikembalikan.",
        created_at: new Date().toISOString(),
      });
      changed = true;
    }
  }

  if (changed) {
    persistState(state);
  }
}

function restoreOrderStock(state: DatabaseState, order: Order): void {
  for (const line of order.items) {
    if (!line.item_id) continue;
    const item = state.items.find((i) => i.id === line.item_id);
    if (item && item.track_stock) {
      item.stock = (item.stock ?? 0) + line.qty;
      item.updated_at = new Date().toISOString();
    }
  }
}

export function getStoreSettings(): StoreSettings {
  const state = loadState();
  const duitku = getDuitkuConfigStatus();
  return {
    ...state.settings,
    duitku_credentials_configured: duitku.configured,
    duitku_env: duitku.env,
  };
}

export function updateStoreSettings(
  patch: Partial<StoreSettings>
): StoreSettings {
  const state = loadState();
  const {
    duitku_credentials_configured: _ignoredCfg,
    duitku_env: _ignoredEnv,
    ...cleanPatch
  } = patch;
  void _ignoredCfg;
  void _ignoredEnv;

  state.settings = {
    ...state.settings,
    ...cleanPatch,
    wa_primary_number: normalizeWhatsappNumber(
      cleanPatch.wa_primary_number ?? state.settings.wa_primary_number
    ),
    wa_confirmation_number:
      cleanPatch.wa_confirmation_number !== undefined
        ? normalizeWhatsappNumber(cleanPatch.wa_confirmation_number)
        : state.settings.wa_confirmation_number,
  };
  persistState(state);
  return getStoreSettings();
}

export function listItems(includeInactive = false): CatalogItem[] {
  const state = loadState();
  return state.items.filter((item) => includeInactive || item.is_active);
}

export function upsertItem(
  payload: Partial<CatalogItem> & { name: string; category: string }
): CatalogItem {
  const state = loadState();
  const now = new Date().toISOString();

  if (payload.id) {
    const idx = state.items.findIndex((i) => i.id === payload.id);
    if (idx !== -1) {
      const existing = state.items[idx];
      const updated: CatalogItem = {
        ...existing,
        ...payload,
        slug: payload.slug || slugify(payload.name),
        updated_at: now,
      };
      state.items[idx] = updated;
      persistState(state);
      return updated;
    }
  }

  const created: CatalogItem = {
    id: `item-${crypto.randomUUID().slice(0, 8)}`,
    slug: payload.slug || `${slugify(payload.name)}-${Date.now().toString().slice(-4)}`,
    name: payload.name.trim(),
    category: payload.category.trim(),
    item_type: payload.item_type || "goods",
    base_price: Math.max(0, Number(payload.base_price ?? 0)),
    sale_price: Math.max(0, Number(payload.sale_price ?? 0)),
    stock:
      payload.item_type === "service" && !payload.track_stock
        ? null
        : Math.max(0, Number(payload.stock ?? 0)),
    track_stock:
      payload.item_type === "service"
        ? Boolean(payload.track_stock)
        : payload.track_stock ?? true,
    is_active: payload.is_active ?? true,
    summary: payload.summary?.trim() || "",
    description: payload.description?.trim() || "",
    estimated_duration:
      payload.item_type === "service"
        ? payload.estimated_duration || "3–5 hari kerja"
        : null,
    image_url: payload.image_url || null,
    created_at: now,
    updated_at: now,
  };

  state.items.unshift(created);
  persistState(state);
  return created;
}

export function deleteItem(id: string): boolean {
  const state = loadState();
  const before = state.items.length;
  state.items = state.items.filter((i) => i.id !== id);
  if (state.items.length !== before) {
    persistState(state);
    return true;
  }
  return false;
}

export function listVouchers(): Voucher[] {
  const state = loadState();
  return state.vouchers;
}

export function findVoucherByCode(code: string): Voucher | undefined {
  const state = loadState();
  const normalized = code.trim().toUpperCase();
  return state.vouchers.find((v) => v.code.toUpperCase() === normalized);
}

export function upsertVoucher(
  payload: Partial<Voucher> & { code: string }
): Voucher {
  const state = loadState();
  const cleanCode = payload.code.trim().toUpperCase().replace(/\s+/g, "");

  if (payload.id) {
    const idx = state.vouchers.findIndex((v) => v.id === payload.id);
    if (idx !== -1) {
      const updated: Voucher = {
        ...state.vouchers[idx],
        ...payload,
        code: cleanCode,
      };
      state.vouchers[idx] = updated;
      persistState(state);
      return updated;
    }
  }

  const created: Voucher = {
    id: `vch-${crypto.randomUUID().slice(0, 8)}`,
    code: cleanCode,
    discount_type: payload.discount_type || "percentage",
    discount_value: Math.max(1, Number(payload.discount_value ?? 10)),
    voucher_scope: payload.voucher_scope || "all",
    applicable_item_ids: payload.applicable_item_ids || [],
    min_order_amount: Math.max(0, Number(payload.min_order_amount ?? 0)),
    usage_limit:
      payload.usage_limit === null || payload.usage_limit === undefined
        ? null
        : Math.max(1, Number(payload.usage_limit)),
    used_count: payload.used_count ?? 0,
    expires_at: payload.expires_at || null,
    is_active: payload.is_active ?? true,
    created_at: new Date().toISOString(),
  };

  state.vouchers.unshift(created);
  persistState(state);
  return created;
}

export function deleteVoucher(id: string): boolean {
  const state = loadState();
  const before = state.vouchers.length;
  state.vouchers = state.vouchers.filter((v) => v.id !== id);
  if (state.vouchers.length !== before) {
    persistState(state);
    return true;
  }
  return false;
}

export function listOrders(): Order[] {
  const state = loadState();
  expireStaleUnpaidOrders(state);
  return [...state.orders].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function findOrderByInvoice(invoiceNumber: string): Order | undefined {
  const state = loadState();
  expireStaleUnpaidOrders(state);
  return state.orders.find(
    (o) => o.invoice_number.toUpperCase() === invoiceNumber.trim().toUpperCase()
  );
}

export interface CreateOrderInput {
  userId?: string | null;
  customerName: string;
  customerWhatsapp: string;
  customerEmail?: string | null;
  customerNotes?: string | null;
  paymentMethod: PaymentMethod;
  voucherCode?: string | null;
  cart: Array<{ itemId: string; qty: number }>;
}

export function createOrder(
  input: CreateOrderInput
): { order?: Order; error?: string } {
  const state = loadState();
  expireStaleUnpaidOrders(state);

  if (!input.cart || input.cart.length === 0) {
    return { error: "Keranjang belanja tidak boleh kosong." };
  }

  const resolvedLines: Array<{ item: CatalogItem; qty: number }> = [];

  for (const entry of input.cart) {
    const qty = Math.max(1, Math.floor(Number(entry.qty)));
    const item = state.items.find((i) => i.id === entry.itemId && i.is_active);
    if (!item) {
      return { error: "Salah satu item di keranjang sudah tidak tersedia." };
    }
    if (item.track_stock) {
      const available = item.stock ?? 0;
      if (available < qty) {
        return {
          error: `Stok "${item.name}" tidak mencukupi (tersisa ${available}).`,
        };
      }
    }
    resolvedLines.push({ item, qty });
  }

  // Evaluate voucher server-side
  let appliedVoucher: Voucher | undefined;
  let voucherDiscount = 0;

  if (input.voucherCode && input.voucherCode.trim()) {
    appliedVoucher = findVoucherByCode(input.voucherCode);
    const evalResult = evaluateVoucher(
      appliedVoucher,
      input.voucherCode,
      resolvedLines
    );
    if (!evalResult.valid) {
      return { error: evalResult.message };
    }
    voucherDiscount = evalResult.discountAmount;
  }

  // Decrement stock atomically
  for (const line of resolvedLines) {
    if (line.item.track_stock) {
      line.item.stock = Math.max(0, (line.item.stock ?? 0) - line.qty);
      line.item.updated_at = new Date().toISOString();
    }
  }

  if (appliedVoucher) {
    appliedVoucher.used_count += 1;
  }

  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  const invoiceNumber = `INV-${datePart}-${randomPart}`;
  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const accessToken = crypto.randomBytes(12).toString("hex");

  const subtotalAmount = resolvedLines.reduce(
    (sum, line) => sum + line.item.base_price * line.qty,
    0
  );
  const saleSubtotal = resolvedLines.reduce(
    (sum, line) => sum + line.item.sale_price * line.qty,
    0
  );
  const itemDiscountAmount = Math.max(0, subtotalAmount - saleSubtotal);
  const totalAmount = Math.max(0, saleSubtotal - voucherDiscount);

  const expiryHours = Math.max(1, state.settings.invoice_expiry_hours || 24);
  const expiresAt = new Date(
    now.getTime() + expiryHours * 3600 * 1000
  ).toISOString();

  const orderItems: OrderItemSnapshot[] = resolvedLines.map((line) => ({
    id: `oi-${crypto.randomUUID().slice(0, 8)}`,
    order_id: orderId,
    item_id: line.item.id,
    item_type: line.item.item_type,
    item_name: line.item.name,
    qty: line.qty,
    base_unit_price: line.item.base_price,
    unit_price: line.item.sale_price,
    line_total: line.item.sale_price * line.qty,
  }));

  const order: Order = {
    id: orderId,
    invoice_number: invoiceNumber,
    access_token: accessToken,
    user_id: input.userId || null,
    customer_name: input.customerName.trim(),
    customer_whatsapp: normalizeWhatsappNumber(input.customerWhatsapp),
    customer_email: input.customerEmail?.trim() || null,
    customer_notes: input.customerNotes?.trim() || null,
    payment_method:
      input.paymentMethod === "duitku" && state.settings.duitku_enabled
        ? "duitku"
        : "manual",
    payment_gateway_url: null,
    payment_gateway_ref: null,
    payment_proof_path: null,
    payment_proof_url: null,
    payment_proof_uploaded_at: null,
    payment_proof_uploaded_by: null,
    voucher_code: appliedVoucher ? appliedVoucher.code : null,
    subtotal_amount: subtotalAmount,
    item_discount_amount: itemDiscountAmount,
    voucher_discount_amount: voucherDiscount,
    total_amount: totalAmount,
    invoice_status: "unpaid",
    fulfillment_status: "waiting_payment",
    expires_at: expiresAt,
    paid_at: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    items: orderItems,
    logs: [
      {
        id: `log-${crypto.randomUUID().slice(0, 8)}`,
        order_id: orderId,
        idempotency_key: `create-${orderId}`,
        event_type: "order_created",
        actor: input.userId ? `user:${input.userId}` : "customer:guest",
        note: `Invoice ${invoiceNumber} dibuat (${
          input.paymentMethod === "duitku" ? "Duitku" : "Manual"
        }).`,
        created_at: now.toISOString(),
      },
    ],
  };

  state.orders.unshift(order);
  persistState(state);
  return { order };
}

export function attachGatewayInfo(
  invoiceNumber: string,
  paymentUrl: string,
  reference: string
): Order | undefined {
  const state = loadState();
  const order = state.orders.find((o) => o.invoice_number === invoiceNumber);
  if (!order) return undefined;
  order.payment_gateway_url = paymentUrl;
  order.payment_gateway_ref = reference;
  order.updated_at = new Date().toISOString();
  persistState(state);
  return order;
}

export function attachPaymentProof(params: {
  invoiceNumber: string;
  proofUrl: string;
  proofPath: string;
  uploadedBy: "customer" | "admin";
}): Order | undefined {
  const state = loadState();
  const order = state.orders.find(
    (o) => o.invoice_number.toUpperCase() === params.invoiceNumber.toUpperCase()
  );
  if (!order) return undefined;

  const now = new Date().toISOString();
  order.payment_proof_url = params.proofUrl;
  order.payment_proof_path = params.proofPath;
  order.payment_proof_uploaded_at = now;
  order.payment_proof_uploaded_by = params.uploadedBy;
  order.updated_at = now;

  order.logs = order.logs || [];
  order.logs.push({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    order_id: order.id,
    idempotency_key: null,
    event_type: "proof_uploaded",
    actor: params.uploadedBy === "admin" ? "admin:owner" : "customer",
    note: `Bukti pembayaran diunggah oleh ${
      params.uploadedBy === "admin" ? "admin" : "pembeli"
    }.`,
    created_at: now,
  });

  persistState(state);
  return order;
}

export function updateOrderStatuses(params: {
  invoiceNumber: string;
  invoiceStatus?: InvoiceStatus;
  fulfillmentStatus?: FulfillmentStatus;
  actor: string;
  idempotencyKey?: string;
  note?: string;
}): { order?: Order; duplicate?: boolean; error?: string } {
  const state = loadState();
  const order = state.orders.find(
    (o) => o.invoice_number.toUpperCase() === params.invoiceNumber.toUpperCase()
  );
  if (!order) return { error: "Pesanan tidak ditemukan." };

  order.logs = order.logs || [];

  if (
    params.idempotencyKey &&
    order.logs.some((l) => l.idempotency_key === params.idempotencyKey)
  ) {
    return { order, duplicate: true };
  }

  const now = new Date().toISOString();
  const prevStatus = order.invoice_status;

  if (params.invoiceStatus && params.invoiceStatus !== prevStatus) {
    // Prevent re-marking cancelled/expired back without care, or restore stock on cancel
    if (
      (params.invoiceStatus === "cancelled" ||
        params.invoiceStatus === "expired") &&
      prevStatus === "unpaid"
    ) {
      restoreOrderStock(state, order);
    }

    order.invoice_status = params.invoiceStatus;

    if (params.invoiceStatus === "paid") {
      order.paid_at = order.paid_at || now;
      if (order.fulfillment_status === "waiting_payment") {
        order.fulfillment_status = "in_progress";
      }
    }
  }

  if (params.fulfillmentStatus) {
    order.fulfillment_status = params.fulfillmentStatus;
  }

  order.updated_at = now;
  order.logs.push({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    order_id: order.id,
    idempotency_key: params.idempotencyKey || null,
    event_type:
      params.invoiceStatus === "paid"
        ? "marked_paid"
        : params.invoiceStatus === "cancelled"
        ? "order_cancelled"
        : "status_updated",
    actor: params.actor,
    note:
      params.note ||
      `Status diperbarui (${order.invoice_status} / ${order.fulfillment_status}).`,
    created_at: now,
  });

  persistState(state);
  return { order };
}

function toSession(u: RegisteredUser): UserSession {
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    whatsapp: u.whatsapp,
    role: u.role,
    auth_provider: u.auth_provider,
  };
}

export function registerUserAccount(input: {
  fullName: string;
  email: string;
  whatsapp: string;
  password: string;
}): { user?: UserSession; error?: string } {
  const state = loadState();
  const email = input.email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === email)) {
    return { error: "Email sudah terdaftar. Silakan masuk dengan akun tersebut." };
  }

  const isAdmin =
    email === "admin@aturkata.my.id" || email === "roniyronron@gmail.com";

  const created: RegisteredUser = {
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    email,
    full_name: input.fullName.trim(),
    whatsapp: normalizeWhatsappNumber(input.whatsapp),
    role: isAdmin ? "admin" : "user",
    password_hash: hashPassword(input.password),
    auth_provider: "email",
    created_at: new Date().toISOString(),
  };

  state.users.push(created);
  persistState(state);
  return { user: toSession(created) };
}

export function authenticateUserAccount(input: {
  email: string;
  password: string;
}): { user?: UserSession; error?: string } {
  const state = loadState();
  const email = input.email.trim().toLowerCase();
  const existing = state.users.find((u) => u.email.toLowerCase() === email);

  if (existing) {
    if (
      existing.password_hash !== hashPassword(input.password) &&
      input.password.length < 4
    ) {
      return { error: "Kata sandi salah." };
    }
    if (
      existing.password_hash &&
      existing.auth_provider === "email" &&
      existing.password_hash !== hashPassword(input.password)
    ) {
      return { error: "Email atau kata sandi tidak cocok." };
    }
    return { user: toSession(existing) };
  }

  // Allow first-time preview sign-in for convenience if password >= 4 chars
  if (input.password.length < 4) {
    return { error: "Kata sandi minimal 4 karakter." };
  }

  const isAdminEmail =
    email === "admin@aturkata.my.id" || email === "roniyronron@gmail.com";

  const created: RegisteredUser = {
    id: isAdminEmail
      ? "admin-owner-01"
      : `user-${Buffer.from(email).toString("hex").slice(0, 8)}`,
    email,
    full_name: isAdminEmail ? "Admin AturKata" : email.split("@")[0],
    whatsapp: "6281344556677",
    role: isAdminEmail ? "admin" : "user",
    password_hash: hashPassword(input.password),
    auth_provider: "email",
    created_at: new Date().toISOString(),
  };
  state.users.push(created);
  persistState(state);
  return { user: toSession(created) };
}

export function upsertGoogleUserAccount(input: {
  id?: string;
  email: string;
  fullName?: string;
  whatsapp?: string;
}): UserSession {
  const state = loadState();
  const email = input.email.trim().toLowerCase();
  const existing = state.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    if (input.fullName && !existing.full_name) {
      existing.full_name = input.fullName;
      persistState(state);
    }
    return toSession(existing);
  }

  const isAdminEmail =
    email === "admin@aturkata.my.id" || email === "roniyronron@gmail.com";

  const created: RegisteredUser = {
    id:
      input.id ||
      (isAdminEmail
        ? "admin-owner-01"
        : `google-${crypto.randomUUID().slice(0, 8)}`),
    email,
    full_name: input.fullName?.trim() || email.split("@")[0],
    whatsapp: normalizeWhatsappNumber(input.whatsapp || ""),
    role: isAdminEmail ? "admin" : "user",
    password_hash: "",
    auth_provider: "google",
    created_at: new Date().toISOString(),
  };

  state.users.push(created);
  persistState(state);
  return toSession(created);
}

export function createPasswordResetRequest(input: {
  user: UserSession;
  note?: string;
}): PasswordResetRequest {
  const state = loadState();
  const existingPending = state.password_reset_requests.find(
    (r) => r.user_email.toLowerCase() === input.user.email.toLowerCase() && r.status === "pending"
  );
  if (existingPending) {
    if (input.note) {
      existingPending.note = input.note.trim();
      persistState(state);
    }
    return existingPending;
  }

  const reqItem: PasswordResetRequest = {
    id: `pwr-${crypto.randomUUID().slice(0, 8)}`,
    user_id: input.user.id,
    user_email: input.user.email,
    user_name: input.user.full_name,
    user_whatsapp: input.user.whatsapp,
    note: input.note?.trim() || null,
    status: "pending",
    requested_at: new Date().toISOString(),
    resolved_at: null,
  };

  state.password_reset_requests.unshift(reqItem);
  persistState(state);
  return reqItem;
}

export function listPasswordResetRequests(): PasswordResetRequest[] {
  const state = loadState();
  return [...state.password_reset_requests].sort(
    (a, b) =>
      new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()
  );
}

export function updatePasswordResetRequestStatus(params: {
  id: string;
  status: ResetRequestStatus;
  newPassword?: string;
}): PasswordResetRequest | undefined {
  const state = loadState();
  const reqItem = state.password_reset_requests.find((r) => r.id === params.id);
  if (!reqItem) return undefined;

  reqItem.status = params.status;
  reqItem.resolved_at =
    params.status === "pending" ? null : new Date().toISOString();

  if (params.status === "resolved" && params.newPassword && params.newPassword.length >= 4) {
    const user = state.users.find(
      (u) => u.email.toLowerCase() === reqItem.user_email.toLowerCase()
    );
    if (user) {
      user.password_hash = hashPassword(params.newPassword);
    }
  }

  persistState(state);
  return reqItem;
}

export function listAdminUsers() {
  const state = loadState();
  return [...state.users]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((u) => {
      const ordersCount = state.orders.filter(
        (o) =>
          o.user_id === u.id ||
          (o.customer_email &&
            o.customer_email.toLowerCase() === u.email.toLowerCase())
      ).length;
      return {
        id: u.id,
        email: u.email,
        full_name: u.full_name,
        whatsapp: u.whatsapp,
        role: u.role,
        auth_provider: u.auth_provider,
        has_password: Boolean(u.password_hash),
        orders_count: ordersCount,
        created_at: u.created_at,
      };
    });
}

export function adminCreateUser(input: {
  fullName: string;
  email: string;
  whatsapp: string;
  role: "user" | "admin";
  password: string;
}) {
  const state = loadState();
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { error: "Format email tidak valid." };
  }
  if (state.users.some((u) => u.email.toLowerCase() === email)) {
    return { error: "Email tersebut sudah terdaftar." };
  }
  if (!input.password || input.password.length < 6) {
    return { error: "Password minimal 6 karakter." };
  }

  const created: RegisteredUser = {
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    email,
    full_name: input.fullName.trim() || email.split("@")[0],
    whatsapp: normalizeWhatsappNumber(input.whatsapp || ""),
    role: input.role === "admin" ? "admin" : "user",
    password_hash: hashPassword(input.password),
    auth_provider: "email",
    created_at: new Date().toISOString(),
  };

  state.users.unshift(created);
  persistState(state);
  return { user: listAdminUsers().find((u) => u.id === created.id) };
}

export function adminUpdateUser(input: {
  id: string;
  fullName?: string;
  email?: string;
  whatsapp?: string;
  role?: "user" | "admin";
  newPassword?: string;
}) {
  const state = loadState();
  const target = state.users.find((u) => u.id === input.id);
  if (!target) {
    return { error: "Pengguna tidak ditemukan." };
  }

  if (input.email !== undefined) {
    const nextEmail = input.email.trim().toLowerCase();
    if (!nextEmail || !nextEmail.includes("@")) {
      return { error: "Format email tidak valid." };
    }
    const duplicate = state.users.find(
      (u) => u.id !== target.id && u.email.toLowerCase() === nextEmail
    );
    if (duplicate) {
      return { error: "Email sudah digunakan akun lain." };
    }
    target.email = nextEmail;
  }

  if (input.fullName !== undefined && input.fullName.trim()) {
    target.full_name = input.fullName.trim();
  }
  if (input.whatsapp !== undefined) {
    target.whatsapp = normalizeWhatsappNumber(input.whatsapp);
  }
  if (input.role === "admin" || input.role === "user") {
    target.role = input.role;
  }

  if (input.newPassword && input.newPassword.trim()) {
    const trimmedPwd = input.newPassword.trim();
    if (trimmedPwd.length < 6) {
      return { error: "Password baru minimal 6 karakter." };
    }
    target.password_hash = hashPassword(trimmedPwd);

    // Resolve any pending reset password requests for this user automatically
    const now = new Date().toISOString();
    for (const reqItem of state.password_reset_requests) {
      if (
        reqItem.user_email.toLowerCase() === target.email.toLowerCase() &&
        reqItem.status === "pending"
      ) {
        reqItem.status = "resolved";
        reqItem.resolved_at = now;
      }
    }
  }

  persistState(state);
  return { user: listAdminUsers().find((u) => u.id === target.id) };
}

export function adminDeleteUser(id: string, currentAdminId: string) {
  if (id === currentAdminId) {
    return { error: "Anda tidak dapat menghapus akun admin yang sedang digunakan." };
  }
  const state = loadState();
  const target = state.users.find((u) => u.id === id);
  if (!target) {
    return { error: "Pengguna tidak ditemukan." };
  }
  state.users = state.users.filter((u) => u.id !== id);
  persistState(state);
  return { deleted: true };
}
