# Referensi Alur Coding & Arsitektur Sistem — Katalog Aturkata

Dokumen ini adalah referensi teknis lengkap untuk coding agent yang memodifikasi, men-debug, atau menambah fitur pada aplikasi **Katalog Aturkata**. Seluruh nama file, fungsi, endpoint, kolom database, RPC, cookie, key `localStorage`/`sessionStorage`, dan perilaku edge-case di bawah ini merujuk langsung pada implementasi aktual di repository.

---

## Daftar Isi

1. [Ringkasan Stack, Script & Peta Repository](#1-ringkasan-stack-script--peta-repository)
2. [Environment Variables & Mode Kegagalan Aman](#2-environment-variables--mode-kegagalan-aman)
3. [Skema Database Supabase, RPC Atomik, Trigger, RLS & Storage](#3-skema-database-supabase-rpc-atomik-trigger-rls--storage)
4. [Autentikasi, Sesi Cookie HMAC, OAuth Google & Rate Limiting](#4-autentikasi-sesi-cookie-hmac-oauth-google--rate-limiting)
5. [Alur Kelengkapan Nomor WhatsApp](#5-alur-kelengkapan-nomor-whatsapp)
6. [Katalog Publik, Keranjang (`localStorage`) & Detail Produk](#6-katalog-publik-keranjang-localstorage--detail-produk)
7. [Mesin Voucher & Aturan Publik vs Tersembunyi](#7-mesin-voucher--aturan-publik-vs-tersembunyi)
8. [Alur Checkout & Pembuatan Pesanan Atomik](#8-alur-checkout--pembuatan-pesanan-atomik)
9. [Pelacakan Pesanan, Halaman Invoice, Redaksi PII & Bukti Bayar](#9-pelacakan-pesanan-halaman-invoice-redaksi-pii--bukti-bayar)
10. [Webhook Duitku, Transisi Status & Hapus Invoice](#10-webhook-duitku-transisi-status--hapus-invoice)
11. [Dashboard Admin (`/admin`) & 6 Tab Manajemen](#11-dashboard-admin-admin--6-tab-manajemen)
12. [Sistem Tema Warna Dinamis (DB-Backed, Zero-Flash SSR)](#12-sistem-tema-warna-dinamis-db-backed-zero-flash-ssr)
13. [Matriks Lengkap API Endpoint](#13-matriks-lengkap-api-endpoint)
14. [Halaman Publik, SEO & Utilitas Bersama](#14-halaman-publik-seo--utilitas-bersama)
15. [Testing, Konvensi Perubahan & Daftar Gotchas Penting](#15-testing-konvensi-perubahan--daftar-gotchas-penting)

---

## 1. Ringkasan Stack, Script & Peta Repository

### Stack Utama
- **Framework**: Next.js `15.5.31` (App Router, `output: "standalone"`, `images: { unoptimized: true }`)
- **UI**: React `19`, TypeScript `5.8`, Tailwind CSS v4 (`@tailwindcss/postcss`), `lucide-react`
- **Backend/Data**: Supabase Auth, PostgreSQL (via `@supabase/supabase-js ^2.49.1`), Supabase Storage
- **Payment Gateway (Opsional)**: Duitku (Inquiry & Webhook berbasis MD5 signature)

### Script (`package.json`)
| Script | Perintah | Fungsi |
| --- | --- | --- |
| `dev` | `next dev -p 3000 -H 0.0.0.0` | Dev server port 3000 |
| `build` | `next build` | Build produksi (standalone) |
| `start` | `next start -p 3000 -H 0.0.0.0` | Start server produksi |
| `lint` | `eslint .` | Pemeriksaan ESLint |
| `test` | `tsx --test tests/voucher-engine.test.ts` | Unit test mesin voucher |

### Peta Struktur File Utama
```text
├── next.config.ts
├── supabase/schema.sql                 # Skema SQL idempotent (tabel, RPC, trigger, RLS, storage, seed)
├── tests/voucher-engine.test.ts        # Unit test murni untuk voucher-engine.ts
├── public/images/                      # Aset statis fallback/showcase (hero-studio.webp, item-*.webp)
└── src/
    ├── types/catalog.ts                # Tipe domain (CatalogItem, Voucher, Order, StoreSettings, dll.)
    ├── hooks/useOverlayDismiss.ts      # Hook ESC close + body scroll lock untuk modal/drawer
    ├── lib/
    │   ├── session.ts                  # Cookie sesi HMAC-SHA256 (aturkata_session)
    │   ├── rate-limit.ts               # Sliding-window rate limiter in-memory
    │   ├── voucher-engine.ts           # Engine evaluasi voucher murni (client & server)
    │   ├── theme.ts                    # 7 token warna, 5 preset, validasi HEX, kontras WCAG, CSS builder
    │   ├── format.ts                   # Formatter Rupiah, tanggal, normalisasi & validasi WhatsApp
    │   ├── image-compress.ts           # Kompresi gambar client-side ke JPEG data URL (canvas)
    │   ├── payments/duitku.ts          # Pembuatan transaksi & verifikasi webhook MD5 Duitku
    │   └── supabase/
    │       ├── client.ts               # Singleton Supabase browser (detectSessionInUrl: false)
    │       ├── server.ts               # Admin client, Public server client, User Bearer client
    │       ├── shared.ts               # Konstanta & helper error (MISSING_SECRET_ERROR, dll.)
    │       ├── sync.ts                 # Barrel re-export semua modul domain supabase/*
    │       ├── items.ts                # CRUD katalog & lookup by slug
    │       ├── orders.ts               # Create atomik, lazy expiry, list, find, update, delete, proof
    │       ├── vouchers.ts             # CRUD voucher & public voucher filter
    │       ├── settings.ts             # Fetch/upsert store_settings + fallback PGRST204
    │       └── users.ts                # Admin manajemen user & password reset requests
    ├── components/
    │   ├── Navbar.tsx                  # Header sticky 3-zona (desktop + mobile drawer)
    │   ├── AuthModal.tsx               # Login, Register, Google OAuth, Lupa Password
    │   ├── ProfileModal.tsx            # Profil user, edit WA inline & auto-prompt WA wajib/skip
    │   ├── FloatingWhatsApp.tsx        # Launcher chat WA kanan-bawah
    │   ├── legal/PublicPageShell.tsx   # Shell bersama untuk halaman legal/kontak
    │   ├── catalog/
    │   │   ├── CatalogView.tsx         # Katalog publik, filter, sort, pagination, cart sync
    │   │   ├── ProductDetailClient.tsx # Client view /produk/[slug]
    │   │   ├── ItemDetailModal.tsx     # Modal quick-view produk
    │   │   └── ItemMedia.tsx           # Gambar + fallback kartu terstruktur
    │   ├── checkout/
    │   │   └── CheckoutDrawer.tsx      # Drawer keranjang, voucher publik/manual, form & submit checkout
    │   └── admin/
    │       ├── AdminTableControls.tsx  # Pagination (default 7), sort toolbar & sortable header
    │       ├── OrdersTab.tsx           # Tab pesanan, salin link invoice, bukti bayar, hapus non-paid
    │       ├── CatalogTab.tsx          # Tab CRUD produk/jasa + upload gambar
    │       ├── VouchersTab.tsx         # Tab CRUD voucher (publik/tersembunyi, scope spesifik)
    │       ├── UserManagementTab.tsx   # Tab user & permintaan reset password
    │       ├── FinanceTab.tsx          # Tab keuangan (paid only) + ekspor CSV aman
    │       ├── SettingsTab.tsx         # Tab pengaturan toko (View → Edit → Save → Confirm)
    │       └── ThemeColorEditor.tsx    # Editor 7 token warna, 5 preset, live preview & warning WCAG
    └── app/
        ├── globals.css                 # Tailwind v4 @theme inline -> runtime CSS variables
        ├── layout.tsx                  # force-dynamic SSR, injeksi <style id="aturkata-theme">
        ├── page.tsx & katalog/page.tsx # Katalog utama
        ├── produk/[slug]/page.tsx      # Detail produk SSR + OG/Twitter/JSON-LD
        ├── pesanan/page.tsx            # Riwayat pesanan user & cek invoice tamu
        ├── order/page.tsx              # Re-export @/app/pesanan/page
        ├── invoice/[invoice_number]/page.tsx # Halaman invoice printable + upload bukti bayar
        ├── auth/callback/page.tsx      # Handler OAuth Google (implicit & PKCE)
        ├── admin/page.tsx              # Shell Dashboard Admin (guard, sidebar/mobile menu, KPI)
        ├── contact/page.tsx, privacy-policy/page.tsx, terms-of-service/page.tsx
        ├── robots.ts & sitemap.ts      # SEO dynamic robots & sitemap
        ├── error.tsx & not-found.tsx   # Error boundary & 404
        ├── favicon.ico, icon.png, apple-icon.png
        └── api/...                     # 15 route handler (lihat Bab 13)
```

---

## 2. Environment Variables & Mode Kegagalan Aman

Semua variable didefinisikan di `.env.example` (jangan pernah commit secret ke repo):

| Variable | Sifat | Kegunaan & Fallback |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Publik | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publik | Key anon/publishable (fallback legacy: `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |
| `SUPABASE_SECRET_KEY` | **Server Only** | Service role key untuk **semua** write DB, operasi admin, upload Storage, signed URL, dan pembacaan voucher publik server-side (fallback legacy: `SUPABASE_SERVICE_ROLE_KEY`) |
| `SESSION_SECRET` | **Server Only** | Secret penandatangan cookie HMAC-SHA256. Rantai fallback di `session.ts`: `SESSION_SECRET` → `SUPABASE_SECRET_KEY` → `SUPABASE_SERVICE_ROLE_KEY` → `EPHEMERAL_DEV_SECRET` (acak per proses Node) |
| `DUITKU_MERCHANT_CODE` | **Server Only** | Merchant code Duitku (opsional) |
| `DUITKU_API_KEY` | **Server Only** | API key Duitku untuk signature MD5 (opsional) |
| `DUITKU_ENV` | **Server Only** | `sandbox` (default) atau `production` |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Opsional | Basis URL SEO/sitemap/robots (fallback: `https://katalog.aturkata.my.id`). Callback/return Duitku memakai `req.nextUrl` |

### Aturan Kegagalan `SUPABASE_SECRET_KEY`
- Jika `SUPABASE_SECRET_KEY` tidak tersedia:
  - `getSupabaseAdminClient()` di `src/lib/supabase/server.ts` mengembalikan `null`.
  - **Jangan pernah memalsukan operasi tulis ke database atau mengembalikan sukses palsu.**
  - Route tulis/admin/private-read (termasuk `GET /api/vouchers/public`) mengembalikan HTTP `503` beserta `MISSING_SECRET_ERROR`.
  - Di UI `/admin/page.tsx`, flag `dbWriteReady` menampilkan banner peringatan kepada admin.

---

## 3. Skema Database Supabase, RPC Atomik, Trigger, RLS & Storage

File sumber kebenaran: **`supabase/schema.sql`** (100% idempotent, aman dijalankan berulang kali).

### 3.1 Daftar Tabel (8 Tabel)

1. **`public.profiles`**
   - `id` (uuid PK, FK → `auth.users(id)` `ON DELETE CASCADE`)
   - `full_name`, `phone` (menyimpan nomor WhatsApp), `role` (`CHECK ('user','admin')` default `'user'`)
   - `created_at`, `updated_at`
2. **`public.items`**
   - `id` (uuid PK), `slug` (unique), `name`, `category`
   - `item_type` (`'goods' | 'service'`)
   - `base_price`, `sale_price`
   - `stock` (nullable), `track_stock` (bool), `is_active` (bool)
   - `summary`, `description`, `estimated_duration`, `image_url`
   - `created_at`, `updated_at`
3. **`public.vouchers`**
   - `id` (uuid PK), `code` (unique uppercase)
   - `discount_type` (`'percentage' | 'fixed'`), `discount_value > 0`
   - `voucher_scope` (`'all' | 'goods' | 'service' | 'specific_items'`)
   - `applicable_item_ids` (jsonb default `'[]'`)
   - `min_order_amount`, `usage_limit` (nullable), `used_count`, `expires_at` (nullable)
   - `is_active` (bool)
   - `is_public` (bool default `false` — ditambahkan lewat migrasi idempotent; voucher lama otomatis **Tersembunyi**)
   - `created_at`, `updated_at`
4. **`public.orders`**
   - `id` (uuid PK), `invoice_number` (unique `INV-YYYYMMDD-XXXX`), `access_token` (16-byte hex)
   - `user_id` (FK → `auth.users(id)` `ON DELETE SET NULL`)
   - `customer_name`, `customer_whatsapp`, `customer_email`, `customer_notes`
   - `payment_method` (`'manual' | 'duitku'`), `payment_gateway_url`, `payment_gateway_ref`
   - `payment_proof_path`, `payment_proof_url`, `payment_proof_uploaded_at`, `payment_proof_uploaded_by` (`'customer' | 'admin'`)
   - `voucher_code`, `subtotal_amount`, `item_discount_amount`, `voucher_discount_amount`, `total_amount`
   - `invoice_status` (`'unpaid' | 'paid' | 'cancelled' | 'expired'`)
   - `fulfillment_status` (`'waiting_payment' | 'in_progress' | 'completed'`)
   - `expires_at`, `paid_at`, `created_at`, `updated_at`
5. **`public.order_items`**
   - `id` (uuid PK), `order_id` (FK → `orders(id)` `ON DELETE CASCADE`), `item_id` (FK → `items(id)` `ON DELETE SET NULL`)
   - `item_type`, `item_name`, `qty > 0`, `base_unit_price`, `unit_price`, `line_total`
6. **`public.payment_logs`**
   - `id` (uuid PK), `order_id` (FK → `orders(id)` `ON DELETE CASCADE`)
   - `idempotency_key` (unique nullable — mencegah eksekusi ganda webhook Duitku)
   - `event_type`, `actor`, `note`, `payload` (jsonb), `created_at`
7. **`public.store_settings`** (singleton `CHECK (id = 1)`)
   - `store_name`, `store_tagline`
   - `wa_primary_number`, `wa_confirmation_number`, `wa_confirmation_template`
   - `invoice_expiry_hours` (default `24`)
   - `catalog_page_size` (default `5`, `CHECK (1..50)`)
   - `support_email`
   - `manual_payment_accounts` (jsonb array)
   - `duitku_enabled` (bool)
   - `theme_colors` (jsonb default palet **Hutan Studio**)
   - `updated_at`
   - Seed default: row `id = 1` (`Katalog Aturkata`) dengan `ON CONFLICT DO NOTHING`.
8. **`public.password_reset_requests`**
   - `id` (uuid PK), `user_id` (FK `ON DELETE SET NULL`)
   - `user_email`, `user_name`, `user_whatsapp`, `note`
   - `status` (`'pending' | 'resolved' | 'dismissed'`)
   - `requested_at`, `resolved_at`

### 3.2 Fungsi/RPC Atomik & Trigger

| Nama | Signature / Trigger | Perilaku |
| --- | --- | --- |
| `is_admin()` | `STABLE SECURITY DEFINER` | Mengembalikan `true` jika `profiles.role = 'admin'` untuk `auth.uid()` |
| `decrement_item_stock` | `(p_item_id, p_qty) -> bool` | Mengurangi stok secara atomik hanya jika `track_stock = true AND stock >= p_qty` |
| `restore_item_stock` | `(p_item_id, p_qty) -> void` | Menambah kembali stok secara atomik jika `track_stock = true` |
| `increment_voucher_usage` | `(p_voucher_id) -> bool` | Menaikkan `used_count` secara atomik dengan syarat `is_active`, kuota belum habis, dan belum expired |
| `decrement_voucher_usage` | `(p_voucher_id) -> void` | `GREATEST(0, used_count - 1)` |
| `handle_new_user()` | Trigger `on_auth_user_created` (`AFTER INSERT ON auth.users`) | Otomatis insert/backfill baris `public.profiles` dengan `full_name`, `phone`, dan `role = 'user'` |

### 3.3 Ringkasan Kebijakan RLS
RLS aktif di semua 8 tabel:
- `items`: publik boleh `SELECT` yang `is_active = true`; admin full access.
- `store_settings`: publik boleh `SELECT`; admin full access.
- `profiles`: user sendiri/admin boleh `SELECT`; user sendiri boleh `INSERT`/`UPDATE`.
- `orders` & `order_items`: pemilik (`user_id = auth.uid()`) & admin boleh `SELECT`; admin full access pada `orders`.
- `vouchers`: hanya admin (akses voucher publik dilakukan server-side via admin client di `/api/vouchers/public`).
- `payment_logs`: hanya admin `SELECT`.
- `password_reset_requests`: self/null boleh `INSERT`; self/admin `SELECT`; admin full access.

### 3.4 Storage Buckets
| Bucket | Akses | Path Penyimpanan | Batas & Format | Pengambilan URL |
| --- | --- | --- | --- | --- |
| `catalog-assets` | `public: true` | `items/{timestamp}-{slug}.{ext}` | Max 5 MB, JPG/PNG/WebP/GIF | Public URL langsung |
| `payment-proofs` | `public: false` (privat) | `{invoice_number}/{timestamp}.{ext}` | Max 5 MB, JPG/PNG/WebP/PDF | Signed URL **3600 detik** (`resolveProofSignedUrl`) |

---

## 4. Autentikasi, Sesi Cookie HMAC, OAuth Google & Rate Limiting

### 4.1 Sesi Cookie (`src/lib/session.ts`)
- Nama cookie: **`aturkata_session`**
- Format payload: `base64url(JSON).base64url(HMAC-SHA256-signature)`
- Verifikasi tanda tangan memakai `crypto.timingSafeEqual` (anti timing-attack).
- Opsi cookie:
  - `httpOnly: true`
  - `sameSite: "lax"`
  - `secure: isHttpsRequest(req)` (memeriksa `x-forwarded-proto` dan `req.nextUrl.protocol`)
  - `path: "/"`
  - `maxAge`: 7 hari

### 4.2 Rate Limiter (`src/lib/rate-limit.ts`)
Sliding-window berbasis `Map<scope:ipOrId, { timestamps }>` di memori Node, cleanup otomatis tiap 60 detik. Melebihi batas mengembalikan HTTP `429` dengan header `Retry-After`.

| Scope | Batas | Kunci |
| --- | --- | --- |
| `auth` | 15 / 60 detik | IP |
| `auth-profile` | 20 / 60 detik | IP |
| `reset-password` | 5 / 5 menit | `session.id` |
| `voucher-public` | 40 / 60 detik | IP |
| `voucher-validate` | 25 / 60 detik | IP |
| `checkout` | 10 / 60 detik | IP |
| `orders-guest-lookup` | 15 / 60 detik | IP (di-bypass untuk admin) |

### 4.3 Klien Supabase (`client.ts` & `server.ts`)
- **Browser client** (`client.ts`): singleton dengan **`detectSessionInUrl: false`** secara sengaja untuk mencegah race condition PKCE dengan halaman `/auth/callback`.
- **Server clients** (`server.ts`):
  1. `getSupabaseAdminClient()` — menggunakan `SUPABASE_SECRET_KEY`; mengembalikan `null` bila key tidak ada.
  2. Public server client — menggunakan publishable/anon key (membaca data RLS publik).
  3. User-scoped Bearer client — meneruskan token user.

### 4.4 Alur Registrasi, Login & Logout (`POST/DELETE /api/auth`)
1. **Register** (`mode: "register"`):
   - Validasi: nama ≥ 2 karakter, regex email, WA valid (`isValidWhatsappNumber`), password ≥ 6 karakter.
   - `supabase.auth.signUp` dengan metadata `{ full_name, phone }`.
   - Menjalankan `resolveAndEnsureProfile`.
   - Jika konfirmasi email diperlukan (`!data.session`) → return `202`.
   - Jika langsung aktif → sign & set cookie `aturkata_session`.
2. **Login** (`mode: "login"`):
   - `signInWithPassword` → `resolveAndEnsureProfile` → sign & set cookie `aturkata_session`.
3. **Logout** (`DELETE /api/auth`):
   - Menghapus cookie `aturkata_session`.

### 4.5 Alur Google OAuth End-to-End
1. Di `AuthModal.tsx`, tombol Google memanggil `supabase.auth.signInWithOAuth({ provider: "google", redirectTo: window.location.origin + "/auth/callback" })`.
2. Jaring pengaman di `CatalogView.tsx`: jika ada `access_token=`, `code=`, atau `error_description=` nyasar di URL hash/search beranda, langsung redirect ke `/auth/callback`.
3. Di `/auth/callback/page.tsx`:
   - Memakai `startedRef` agar React StrictMode tidak mengeksekusi konsumsi token/PKCE dua kali.
   - Menangani 3 jalur sesi:
     1. Implicit tokens di hash (`setSession`)
     2. PKCE `code` di query (`exchangeCodeForSession`)
     3. Fallback `getSession`
   - Membersihkan token dari address bar via `window.history.replaceState`.
   - Mengirim `POST /api/auth` dengan `{ mode: "google-callback", accessToken }`.
4. Di server (`POST /api/auth` `google-callback`):
   - Memvalidasi token via `supa.auth.getUser(token)`.
   - Menjalankan `resolveAndEnsureProfile` dan menandatangani cookie `aturkata_session`.
5. Kembali ke client callback:
   - Jika `!user.whatsapp`, **menghapus** flag `sessionStorage["aturkata_wa_skip_<userId>"]` agar prompt pelengkapan WA muncul setelah login.
   - Redirect keras via `window.location.replace("/")`.

---

## 5. Alur Kelengkapan Nomor WhatsApp

Karena login Google melewati input nomor WhatsApp, aplikasi memiliki 4 titik terpadu:

1. **Auto-Prompt Skippable (`ProfileModal.tsx`)**
   - `ProfileModal` dipasang di **semua 6 shell client** (`CatalogView`, `ProductDetailClient`, `PublicPageShell`, `admin/page.tsx`, `pesanan/page.tsx`, `invoice/[invoice_number]/page.tsx`) dengan prop `onUserUpdate`.
   - Ketika user login, `user.whatsapp` kosong, `sessionStorage["aturkata_wa_skip_<id>"] !== "1"`, dan `ProfileModal` sedang tertutup → otomatis muncul dialog **"Lengkapi Nomor WhatsApp"**.
   - Menekan **"Nanti saja"**, tombol `X`, atau `ESC` menyimpan `sessionStorage["aturkata_wa_skip_<id>"] = "1"` (di-reset saat login Google berikutnya).
2. **Edit & Simpan Profil (`PATCH /api/auth/profile`)**
   - Validasi & normalisasi nomor WA.
   - Update `public.profiles.phone` (sumber kebenaran utama).
   - Best-effort sync ke `auth.admin.updateUserById` (`user_metadata.phone`).
   - Re-sign cookie `aturkata_session` dengan data terbaru.
   - Menghapus flag skip di `sessionStorage` dan memanggil `onUserUpdate`.
3. **Auto-Save WA dari Checkout (`CheckoutDrawer.tsx` → `POST /api/checkout`)**
   - Jika user login dan belum punya WA, muncul checkbox **aktif secara default** untuk menyimpan nomor WA dari form checkout ke profil.
   - Mengirim `saveWhatsappToProfile: true`.
   - Setelah pesanan berhasil dibuat, server melakukan best-effort update `profiles.phone` + `user_metadata.phone` + re-sign cookie + mengembalikan `updatedUser`. Kegagalan sinkronisasi profil **tidak pernah** menggagalkan pembuatan pesanan.
4. **Visibilitas & Edit di Admin (`UserManagementTab.tsx`)**
   - User tanpa WA ditandai badge/teks amber `"Belum diisi"`.
   - Admin dapat mengisi/mengubah WA lewat `PATCH /api/admin/users`.

---

## 6. Katalog Publik, Keranjang (`localStorage`) & Detail Produk

### 6.1 `CatalogView.tsx`
- Memuat `/api/catalog` dan `/api/auth` saat mount.
- Menghidrasi keranjang dari `localStorage["aturkata_cart_v1"]`.
- **Reconciliation Keranjang Otomatis**: setiap kali daftar `items` live diterima, keranjang difilter & disinkronkan:
  - Menghapus item yang sudah nonaktif (`!is_active`) atau stok habis (`track_stock && stock <= 0`).
  - Membatasi `qty` maksimal ke `stock` (jika `track_stock`) atau `99`.
- Kontrol UX:
  - Search debounced `200ms`.
  - Tab tipe (`all | goods | service`) — sticky di bawah Navbar pada mobile.
  - Filter chip kategori.
  - Sortir: `newest | price_asc | price_desc | discount_desc`.
  - Pagination memakai `settings.catalog_page_size` (default `5`, rentang valid `1..50`).

### 6.2 Detail Produk (`/produk/[slug]/page.tsx`)
- `export const dynamic = "force-dynamic"`.
- Fetch item via `fetchSupabaseItemBySlug` (hanya `is_active = true`); memanggil `notFound()` jika tidak ada.
- `generateMetadata` dinamis untuk OpenGraph, Twitter Card, dan canonical URL.
- Menyuntikkan JSON-LD schema `Product` atau `Service` (karakter `<` di-escape menjadi `\u003c`).
- Komponen `ProductDetailClient.tsx` memakai key `localStorage` yang sama (`aturkata_cart_v1`) dan mendukung fitur share (Web Share API dengan fallback salin clipboard).

### 6.3 Media Produk (`ItemMedia.tsx`)
- Render `<img>` dengan `referrerPolicy="no-referrer"`.
- Event `onError` beralih otomatis ke fallback kartu berisi ikon, kategori, nama item, dan tipe (`goods`/`service`).

---

## 7. Mesin Voucher & Aturan Publik vs Tersembunyi

### 7.1 `src/lib/voucher-engine.ts` (Pure Function)
Digunakan identik di client (UX cepat) dan server (sumber kebenaran saat checkout). Urutan evaluasi:
1. Trim & uppercase kode voucher.
2. Tolak jika kosong, tidak ditemukan, `!is_active`, melewati `expires_at`, atau `usage_limit !== null && used_count >= usage_limit`.
3. Filter baris keranjang berdasarkan `voucher_scope`:
   - `all`: semua item
   - `goods`: hanya `item_type === "goods"`
   - `service`: hanya `item_type === "service"`
   - `specific_items`: hanya item dengan `applicable_item_ids.includes(line.item.id)`
4. Hitung `eligibleSubtotal` menggunakan **`sale_price * qty`** (bukan `base_price`).
5. Tolak jika `eligibleSubtotal < min_order_amount`.
6. Hitung nominal diskon:
   - `percentage`: `Math.round((eligibleSubtotal * discount_value) / 100)`
   - `fixed`: `Math.min(eligibleSubtotal, Math.round(discount_value))`
7. Clamp hasil ke `[0, eligibleSubtotal]`.

### 7.2 Voucher Publik vs Tersembunyi (`is_public`)
- **Publik (`is_public = true`)**:
  - Diambil lewat `GET /api/vouchers/public` (rate limit `40/60s`).
  - Server memfilter `is_active = true && is_public = true`, belum expired, dan kuota masih tersedia.
  - Data disaring ke bentuk `PublicVoucher` (membuang `id`, `used_count`, `usage_limit`).
  - `CheckoutDrawer` memuat endpoint ini saat drawer dibuka dan menampilkan kartu voucher dengan tombol 1-klik **"Pakai"**.
- **Tersembunyi (`is_public = false`)**:
  - Default untuk voucher baru dan seluruh voucher hasil migrasi SQL lama.
  - Tidak pernah muncul di `GET /api/vouchers/public`.
  - Tetap bisa digunakan melalui input manual via `POST /api/vouchers/validate` dan divalidasi penuh saat checkout.
- **Auto-Revalidasi**: `CheckoutDrawer` otomatis memvalidasi ulang voucher yang sedang terpasang setiap kali isi `cart` berubah.

---

## 8. Alur Checkout & Pembuatan Pesanan Atomik

Endpoint: `POST /api/checkout` → helper `createSupabaseOrder()` di `src/lib/supabase/orders.ts`.

### Urutan Langkah Eksekusi Server
1. Rate limit `checkout` (`10/60s` per IP).
2. Validasi payload: `customer_name`, `customer_whatsapp`, dan format `customer_email`.
3. **Zero-Trust Pricing**: server mengambil ulang data `items` aktif dan `store_settings` dari database (harga/diskon dari client diabaikan).
4. Validasi setiap baris item: `qty` dalam rentang `1..999`, item aktif, pengecekan awal stok.
5. Hitung total server-side:
   - `subtotalAmount` = jumlah `base_price * qty`
   - `saleTotal` = jumlah `sale_price * qty`
   - `itemDiscountAmount` = `subtotalAmount - saleTotal`
   - Evaluasi ulang voucher via `voucher-engine.ts` → `voucherDiscountAmount`
   - `totalAmount = Math.max(0, saleTotal - voucherDiscountAmount)`
6. **Decrement Stok Atomik**:
   - Loop setiap item dengan `track_stock = true` memanggil RPC `decrement_item_stock`.
   - Jika satu item gagal, rollback **seluruh** item yang terlanjur dikurangi menggunakan `restore_item_stock`.
7. **Reservasi Kuota Voucher Atomik**:
   - Jika ada voucher, panggil RPC `increment_voucher_usage`.
   - Jika RPC belum terpasang (`PGRST202`), gunakan fallback optimistic update (`.eq("used_count", prev)`).
   - Jika gagal, jalankan `rollbackStockAndVoucher()`.
8. Generate nomor invoice `INV-YYYYMMDD-XXXX` (4 digit acak), `access_token` (`crypto.randomBytes(16).toString("hex")`), dan `expires_at = now + invoice_expiry_hours`.
9. Insert berurutan: `orders` → `order_items` → `payment_logs` (`event_type: "order_created"`). Jika ada langkah gagal, hapus baris `orders` dan jalankan `rollbackStockAndVoucher()`.
10. Jika `payment_method === "duitku"`:
    - Panggil `createDuitkuTransaction()` (MD5 signature: `{merchantCode}{invoice_number}{amount}{apiKey}`).
    - Jika Duitku belum dikonfigurasi/tidak terjangkau, gunakan fallback URL agar flow tidak crash.
    - Simpan URL & reference lewat `attachSupabaseGatewayInfo()`.
11. Jika `saveWhatsappToProfile === true` dan user login: best-effort sync WA ke profil + cookie.
12. Return `{ order, invoiceUrl: "/invoice/{inv}?t={token}", updatedUser? }`.
13. Client mengosongkan `aturkata_cart_v1`, menutup drawer, dan `router.push(invoiceUrl)`.

---

## 9. Pelacakan Pesanan, Halaman Invoice, Redaksi PII & Bukti Bayar

### 9.1 Lazy Expiry (`expireOverdueSupabaseOrders`)
- Dipanggil otomatis di awal `listSupabaseOrders()` dan `findSupabaseOrderByInvoice()`.
- Mencari pesanan `invoice_status = 'unpaid'` dan `expires_at < now`.
- Memulihkan stok lewat `restore_item_stock`, mengubah status menjadi `'expired'`, dan menulis log `invoice_expired`.
- *(Catatan penting: lihat Bab 15 Gotchas mengenai kuota voucher pada lazy expiry.)*

### 9.2 Akses & Lookup (`GET /api/orders`)
- **Guest Lookup** (`?invoice=&wa4=` dengan panjang `wa4 === 4`): rate limit `15/60s` (bypass untuk admin), mencocokkan invoice (case-insensitive) + 4 digit akhir WA.
- **Admin**: mengembalikan seluruh pesanan lengkap dengan item, log, dan signed URL bukti bayar.
- **Customer login**: mengembalikan pesanan yang cocok dengan `user_id === session.id`, nomor WA ternormalisasi, atau email lowercase.
- **Tamu tanpa parameter lookup**: mengembalikan `[]`.
- Halaman `/pesanan` (dan alias `/order` yang me-re-export `/pesanan`) menyediakan 2 tab untuk user login (`Riwayat Pesanan Saya` + filter search/status/tanggal, dan `Cek Invoice Tamu`), sedangkan tamu langsung melihat form lookup.

### 9.3 Kontrol Akses & Redaksi PII Invoice (`GET /api/orders/[invoice_number]`)
Dianggap berwenang (`isOwnerOrAdmin`) jika memenuhi **salah satu**:
- Admin
- `order.user_id === session.id`
- Nomor WA profil cocok (setelah normalisasi)
- Email cocok
- Query `?t=` cocok dengan `order.access_token`
- Query `?wa4=` cocok dengan 4 digit akhir `order.customer_whatsapp`

Jika **tidak berwenang**, endpoint tetap mengembalikan `200` dengan **data PII disamarkan**:
- `access_token: ""`
- `customer_name: "Pembeli (Terverifikasi)"`
- `customer_whatsapp: "••••"`
- `customer_email`, `customer_notes`, dan `logs` dikosongkan
- `payment_proof_url: "verified-hidden"` (jika bukti sudah ada)
- `canUploadProof: false`

### 9.4 Kompresi & Unggah Bukti Bayar (`POST /api/orders/[invoice_number]/proof`)
- **Client**: `compressImageToDataUrl()` mengompresi gambar ke JPEG data URL via canvas (maxWidth `1280`, quality `0.8`). File PDF dikirim langsung sebagai base64 mentah.
- **Server**:
  1. Verifikasi otorisasi (`403` jika tidak berwenang).
  2. Validasi format `data:<mime>;base64,...` (JPG/PNG/WebP/PDF, ukuran max `5 MB`).
  3. Upload ke bucket privat `payment-proofs` di path `{invoice_number}/{timestamp}.{ext}`.
  4. Buat signed URL berdurasi `3600` detik.
  5. Perbarui metadata `orders` (`payment_proof_uploaded_by: 'admin' | 'customer'`).
  6. Catat `payment_logs` (`event_type: "proof_uploaded"`).

### 9.5 Halaman Invoice Printable (`/invoice/[invoice_number]/page.tsx`)
- Mendukung cetak via `@media print` (menyembunyikan `.no-print`, mereset background/border di `.print-container`).
- Countdown live tiap 1 detik saat `invoice_status === "unpaid"`.
- Tombol salin total tagihan & nomor rekening manual.
- CTA Duitku atau daftar rekening transfer manual + kotak unggah/verifikasi bukti bayar.
- Preview pesan konfirmasi WhatsApp dari `store_settings.wa_confirmation_template` dengan tombol menuju `https://wa.me/{targetWa}?text=...` (`wa_confirmation_number` fallback ke `wa_primary_number`).

---

## 10. Webhook Duitku, Transisi Status & Hapus Invoice

### 10.1 Webhook Duitku (`POST /api/webhook/duitku`)
1. Menerima body JSON **atau** `formData`.
2. Memverifikasi signature MD5: `{merchantCode}{amount}{merchantOrderId}{apiKey}`. Return `401` jika tidak cocok.
3. Memetakan `resultCode === "00"` → `'paid'`, selain itu → `'cancelled'`.
4. Memanggil `updateSupabaseOrderStatuses()` dengan `idempotencyKey: "duitku-{reference}-{resultCode}"`.
5. Deduplikasi ditangani constraint `UNIQUE` pada kolom `payment_logs.idempotency_key`.

### 10.2 Update Status Admin (`PATCH /api/orders/[invoice_number]`)
- Khusus admin.
- Saat status berubah ke `paid`:
  - Jika `fulfillment_status` tidak dikirim eksplisit dan status lama adalah `waiting_payment`, otomatis naik ke `in_progress`.
  - `paid_at` diset sekali (tidak ditimpa ulang jika sudah ada).
- Saat status berubah dari `unpaid` → `cancelled` / `expired`: memulihkan stok item via `restore_item_stock`. *(Lihat catatan gotcha di Bab 15 soal kuota voucher.)*

### 10.3 Hapus Invoice (`DELETE /api/orders/[invoice_number]`)
- Khusus admin.
- **Proteksi ketat**: menolak penghapusan jika `invoice_status === "paid"` (HTTP `400`). Hanya `unpaid`, `cancelled`, dan `expired` yang boleh dihapus.
- Jika yang dihapus berstatus `unpaid`:
  - Memulihkan **stok item** (`restore_item_stock`).
  - Memulihkan **kuota voucher** (`decrement_voucher_usage` dengan fallback update jika RPC belum ada).
- Menghapus file bukti bayar di bucket `payment-proofs` (jika ada).
- Menghapus baris `order_items` dan `payment_logs`, lalu menghapus baris `orders`.

---

## 11. Dashboard Admin (`/admin`) & 6 Tab Manajemen

### 11.1 Shell `/admin/page.tsx`
- **Guard**: memeriksa `/api/auth`. User non-admin melihat layar terkunci (`Akses Dashboard Admin`).
- **Banner Konfigurasi**: tampil bila `!dbWriteReady` (`SUPABASE_SECRET_KEY` tidak ada).
- **Navigasi Responsif**:
  - Desktop: sidebar kiri tetap (`w-64`).
  - Mobile: tombol melayang kiri-bawah (`fixed bottom-4 left-4`) membuka side panel modal, lengkap dengan badge jumlah permintaan reset password `pending`.
- **Panel KPI Collapsible**:
  - **Default tertutup (`statsOpen = false`)** di seluruh tab agar ringkas di layar mobile.
  - 4 metrik: `Total Omzet Kotor (Paid)`, `Total Diskon & Voucher`, `Pendapatan Bersih (Paid)`, `Menunggu Verifikasi`.
  - Layout: baris horizontal di mobile, grid 2 kolom di `sm`, 4 kolom di `xl`.
- **Pemuatan Data Paralel** (`loadAdminData`): memanggil `/api/orders`, `/api/catalog?all=1`, `/api/vouchers`, `/api/settings`, `/api/admin/users`, dan `/api/auth/reset-password` via `Promise.all`.

### 11.2 Kontrol Tabel Bersama (`AdminTableControls.tsx`)
Digunakan di seluruh 6 tab admin:
- `DEFAULT_ADMIN_PAGE_SIZE = 7`
- Pilihan jumlah baris: `[5, 7, 10, 20, 50, 100]`
- `compareValues`: nilai `null` selalu di akhir, mendukung kolasi numerik lokal Indonesia (`id`).
- `useTablePagination`: otomatis reset ke halaman `1` setiap kali `resetKey` (filter/search/sort) berubah.
- Komponen: `SortableHeader`, `AdminSortToolbar`, `AdminPagination`.

### 11.3 Ringkasan 6 Tab Admin

| Tab | File | Kemampuan & Alur Penting |
| --- | --- | --- |
| **Pesanan & Bukti Bayar** | `OrdersTab.tsx` | Filter status/pencarian, sortir, pagination. Tombol **Salin Link Invoice** (`/invoice/{inv}?t={token}`, fallback clipboard). Drawer detail pesanan: alur aman **Edit → Save → Confirm** untuk perubahan status, upload bukti bayar oleh admin, Audit Trail (`payment_logs`), dan Zona Bahaya hapus invoice (hanya non-`paid`). |
| **Katalog Produk/Jasa** | `CatalogTab.tsx` | Filter tipe (`goods`/`service`), sortir, pagination. Modal Create/Edit dengan alur **Edit → Confirm**. Jika `item_type === "service"`, memaksa `track_stock = false` dan `stock = null`. Collision slug diatasi dengan suffix random base36 saat create baru. Upload gambar via `/api/catalog/upload` (kompresi client maxWidth `1400`, quality `0.82` → bucket publik `catalog-assets`). Hapus inline 2-langkah. |
| **Voucher & Diskon** | `VouchersTab.tsx` | Filter visibilitas (`all \| public \| hidden`), sortir (termasuk kolom `is_public`), pagination. Modal Create/Edit: pilihan scope termasuk picker `specific_items`, radio `is_public` (default `false` / Tersembunyi), alur **Edit → Confirm**, hapus inline. |
| **User & Reset Password** | `UserManagementTab.tsx` | 2 sub-tab (`users` dan `resets`), keduanya tersortir & berpagination. Menandai WA kosong dengan badge amber `"Belum diisi"`. CRUD user & reset password via `/api/admin/users` (memblokir hapus diri sendiri). Resolve/Dismiss permintaan reset password dengan opsi set password baru via `/api/auth/reset-password`. |
| **Keuangan** | `FinanceTab.tsx` | Hanya menghitung pesanan `paid`. Filter rentang tanggal. 5 kartu KPI (termasuk perbandingan omzet Goods vs Service). Sortir & pagination. **Ekspor CSV aman**: menetralisasi formula-injection dengan prefix `'` pada sel yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r`. |
| **Pengaturan Toko** | `SettingsTab.tsx` + `ThemeColorEditor.tsx` | Terkunci di mode View → klik **Edit Pengaturan** → **Simpan Perubahan** → **Konfirmasi**. Mengelola identitas toko, masa berlaku invoice (`1..168` jam), `catalog_page_size` (`1..50`), `support_email`, nomor WA & template konfirmasi (5 token variabel + live preview), daftar dinamis rekening manual, toggle Duitku + status konfigurasi env server, dan editor warna tema. |

---

## 12. Sistem Tema Warna Dinamis (DB-Backed, Zero-Flash SSR)

### Arsitektur End-to-End
1. **Token & Validasi (`src/lib/theme.ts`)**:
   - 7 token warna: `accent`, `accent_hover`, `canvas`, `surface`, `border`, `ink`, `ink_muted`.
   - Tema bawaan `DEFAULT_THEME_COLORS`: **Hutan Studio**.
   - 5 preset siap pakai (`THEME_PRESETS`): `forest`, `navy`, `terracotta`, `charcoal`, `plum`.
   - Validasi ketat regex `HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/` (`isValidHexColor`, `normalizeThemeColors`).
   - `buildThemeCssText()`: menghasilkan string CSS variabel aman, sekaligus menghitung `--border-strong` via `color-mix(in srgb, border 92%, ink 8%)`.
   - `applyThemeToDocument()`: memperbarui isi `<style id="aturkata-theme">` secara instan di browser tanpa reload.
   - `getContrastRatio()`: menghitung rasio kontras WCAG.
2. **Integrasi Tailwind v4 (`src/app/globals.css`)**:
   - Blok `@theme inline` memetakan token utilitas (`--color-accent`, `--color-accent-hover`, `--color-canvas`, `--color-surface`, `--color-hairline`, `--color-stroke`, `--color-ink`, `--color-ink-muted`) ke variabel CSS runtime.
3. **Zero-Flash SSR (`src/app/layout.tsx`)**:
   - `export const dynamic = "force-dynamic"`.
   - Memanggil `fetchSupabaseSettings()` di dalam `try/catch` saat render server.
   - Menyuntikkan `<style id="aturkata-theme">` langsung di dalam `<head>` sebelum halaman dikirim ke browser.
4. **Persistensi & Kompatibilitas Kolom (`src/lib/supabase/settings.ts`)**:
   - Menolak HEX tidak valid dengan HTTP `400`.
   - Daftar `OPTIONAL_SETTINGS_COLS = ["support_email", "catalog_page_size", "theme_colors"]`: jika skema DB belum dimigrasi (`PGRST204`), server tidak crash melainkan mengembalikan HTTP `409` dengan petunjuk migrasi SQL.
5. **Editor Admin (`ThemeColorEditor.tsx` & `SettingsTab.tsx`)**:
   - Menampilkan peringatan kontras jika rasio `accent` vs putih `< 3.5` atau `ink` vs `canvas` `< 4.5`.
   - Saat simpan sukses di `SettingsTab.tsx`, langsung memanggil `applyThemeToDocument()` agar perubahan terlihat seketika.

---

## 13. Matriks Lengkap API Endpoint

| Method | Path | Auth | Rate Limit | Ringkasan Perilaku & Status Penting |
| --- | --- | --- | --- | --- |
| `GET` | `/api/auth` | Opsional | - | Cek sesi aktif dari cookie `aturkata_session` |
| `POST` | `/api/auth` | Publik | `auth` (15/m) | `mode`: `login`, `register` (`202` jika perlu verifikasi email), `google-callback` |
| `DELETE` | `/api/auth` | Publik | - | Hapus cookie sesi (logout) |
| `PATCH` | `/api/auth/profile` | User login | `auth-profile` (20/m) | Update profil/WA (`profiles.phone` + best-effort auth metadata) & re-sign cookie |
| `GET` | `/api/auth/reset-password` | Admin | - | Daftar permintaan reset password |
| `POST` | `/api/auth/reset-password` | User login | `reset-password` (5/5m) | Ajukan permintaan reset password ke admin |
| `PATCH` | `/api/auth/reset-password` | Admin | - | Resolve/dismiss permintaan + opsi set password baru |
| `GET/POST/PATCH/DELETE` | `/api/admin/users` | Admin | - | CRUD user penuh + edit WA; blokir hapus diri sendiri |
| `GET` | `/api/catalog` | Publik (`?all=1` admin) | - | Daftar katalog (aktif saja untuk publik; semua untuk admin) |
| `POST/PATCH/DELETE` | `/api/catalog` | Admin | - | Create/update/delete item katalog (`503` jika secret key hilang) |
| `POST` | `/api/catalog/upload` | Admin | - | Upload gambar ke bucket publik `catalog-assets` (max 5 MB) |
| `GET` | `/api/settings` | Publik | - | Ambil `store_settings` termasuk `theme_colors` & status env Duitku |
| `PATCH` | `/api/settings` | Admin | - | Update pengaturan toko (`400` HEX salah, `409` jika kolom belum dimigrasi) |
| `GET/POST/PATCH/DELETE` | `/api/vouchers` | Admin | - | CRUD lengkap voucher (termasuk `is_public` & `applicable_item_ids`) |
| `GET` | `/api/vouchers/public` | Publik | `voucher-public` (40/m) | Voucher `is_active && is_public` valid (`PublicVoucher`, tanpa ID/kuota). `503` tanpa secret key |
| `POST` | `/api/vouchers/validate` | Publik | `voucher-validate` (25/m) | Validasi voucher publik **atau** tersembunyi terhadap keranjang saat ini |
| `POST` | `/api/checkout` | Publik / Login | `checkout` (10/m) | Buat pesanan atomik, decrement stok & voucher, opsional Duitku & auto-save WA |
| `GET` | `/api/orders` | Login / Admin / Guest Lookup | `orders-guest-lookup` (15/m) | Daftar pesanan (menjalankan lazy expiry di awal) |
| `GET` | `/api/orders/[invoice_number]` | Publik (Redacted) / Owner / Admin | - | Detail invoice; PII disamarkan jika tanpa sesi/token/wa4 valid |
| `PATCH` | `/api/orders/[invoice_number]` | Admin | - | Transisi status bayar & fulfillment (log + restore stok bila cancel/expire dari unpaid) |
| `DELETE` | `/api/orders/[invoice_number]` | Admin | - | Hapus invoice non-`paid` (`400` bila `paid`), restore stok & voucher bila `unpaid`, hapus bukti bayar |
| `POST` | `/api/orders/[invoice_number]/proof` | Owner / Token / wa4 / Admin | - | Upload bukti bayar ke bucket privat `payment-proofs` & generate signed URL 3600s |
| `POST` | `/api/webhook/duitku` | Signature MD5 | - | Terima JSON/formData, verifikasi MD5 (`401` invalid), update status idempoten |

---

## 14. Halaman Publik, SEO & Utilitas Bersama

- **`Navbar.tsx`**: header sticky 3-zona (`Beranda` link eksternal `https://aturkata.my.id`, `Katalog`, `Order`, serta link `Admin` khusus role admin). Mendukung dropdown akun + keranjang desktop dan badge keranjang + drawer menu mobile.
- **`FloatingWhatsApp.tsx`**: launcher topik cepat di kanan-bawah yang membentuk link `wa.me` dari `settings.wa_primary_number`.
- **`PublicPageShell.tsx`**: shell bersama untuk `/contact`, `/privacy-policy`, dan `/terms-of-service` (memuat `/api/settings` & `/api/auth`, merender Navbar, Footer, FloatingWA, `AuthModal`, dan `ProfileModal`).
- **`src/app/robots.ts`**: mengizinkan `/`, `/produk/`, `/contact`, `/privacy-policy`, `/terms-of-service`; memblokir `/admin`, `/api/`, `/invoice/`, `/pesanan`, `/auth/`.
- **`src/app/sitemap.ts`**: `force-dynamic`, menggabungkan halaman statis dengan seluruh `/produk/{slug}` aktif.
- **`src/hooks/useOverlayDismiss.ts`**: menutup modal/drawer via tombol `Escape` dan mengunci scroll `document.body.style.overflow = "hidden"`.

---

## 15. Testing, Konvensi Perubahan & Daftar Gotchas Penting

### Menjalankan Test
- Unit test mesin voucher: `npm test` (`tsx --test tests/voucher-engine.test.ts`).
- Verifikasi build & lint: jalankan `npm run build` dan `npm run lint`. *(Peringatan pre-existing yang diketahui: `@next/next/no-page-custom-font` di `src/app/layout.tsx:65`.)*

### Daftar Gotchas Nyata di Codebase (WAJIB Dibaca Sebelum Mengubah Logika)
1. **Perbedaan Pemulihan Kuota Voucher antar Alur Order**:
   - `deleteSupabaseOrderByInvoice` (hapus invoice `unpaid`) memulihkan **keduanya**: stok item (`restore_item_stock`) **dan** kuota voucher (`decrement_voucher_usage`).
   - `expireOverdueSupabaseOrders` (lazy expiry) dan `updateSupabaseOrderStatuses` (transisi `unpaid` → `cancelled`/`expired`) saat ini **hanya memulihkan stok item**, **belum** memanggil `decrement_voucher_usage` — meskipun teks konfirmasi di UI `OrdersTab` menyebut kuota voucher ikut dipulihkan. Jika Anda diminta menyempurnakan konsistensi kuota voucher, perbaiki kedua fungsi tersebut di `src/lib/supabase/orders.ts`.
2. **Fixture Test Voucher (`tests/voucher-engine.test.ts`)**:
   - Helper `makeVoucher` di file test belum mencantumkan properti `is_public` (ditambahkan belakangan ke interface `Voucher`). Perhatikan ini jika TypeScript strict checking gagal pada test.
3. **Fallback `SESSION_SECRET` Ephemeral**:
   - Jika `SESSION_SECRET`, `SUPABASE_SECRET_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` semuanya kosong, `session.ts` membuat secret acak per proses. Sesi login akan langsung batal setiap server restart.
4. **Rate Limiter Bersifat Per-Proses**:
   - `src/lib/rate-limit.ts` menyimpan state di `Map` in-memory Node, sehingga tidak terbagi lintas instance jika di-scale horizontal/serverless.
5. **Jangan Ubah `detectSessionInUrl: false`**:
   - Di `src/lib/supabase/client.ts`, opsi ini sengaja dimatikan agar Supabase client tidak mengonsumsi parameter PKCE `?code=` lebih dulu sebelum `/auth/callback/page.tsx` selesai memproses dan menukarnya dengan cookie sesi server.
6. **Perilaku `503` Tanpa `SUPABASE_SECRET_KEY`**:
   - Di lingkungan tanpa `SUPABASE_SECRET_KEY`, respons `503` pada endpoint tulis/admin dan `GET /api/vouchers/public` adalah **perilaku keamanan yang disengaja** (bukan bug). Jangan menggantinya dengan mock write atau bypass in-memory.
