# Katalog Aturkata

Aplikasi **Katalog Barang, Produk Digital & Jasa Freelancer** berbasis Next.js 15 (App Router), TypeScript, Tailwind CSS v4, dan Supabase (Auth, PostgreSQL, Storage).

## Fitur & Rute Utama

- **Katalog Publik (`/`)**: Pencarian real-time, filter tipe (`Barang` / `Jasa`) & kategori, harga coret dengan persentase diskon otomatis, modal detail cepat, keranjang persisten dengan rekonsiliasi harga/stok live, serta *guest checkout* atau akun pelanggan.
- **Halaman Detail Produk SEO (`/produk/[slug]`)**: Halaman terpisah lengkap dengan metadata OpenGraph, Twitter Card, Schema.org JSON-LD (`Product`/`Service`), tombol salin/bagikan tautan, dan sinkronisasi langsung ke keranjang.
- **SEO Teknis (`/sitemap.xml` & `/robots.txt`)**: `sitemap.ts` dinamis memuat semua halaman publik & item aktif dari Supabase; `robots.ts` membatasi rute privat (`/admin`, `/api/`, `/invoice/`, `/pesanan`, `/auth/`).
- **Aturan Voucher Bertarget**: Mendukung cakupan `all`, `goods`, `service`, dan `specific_items` dengan validasi sisi server, kuota atomik melalui fungsi PostgreSQL (`increment_voucher_usage` / `decrement_voucher_usage`), dan rollback otomatis bila penyimpanan pesanan gagal.
- **Riwayat Pesanan (`/pesanan`) & Tagihan (`/invoice/[invoice_number]`)**: Countdown kedaluwarsa invoice, salin rekening/QRIS, kompresi gambar sebelum unggah bukti bayar ke bucket `payment-proofs`, konfirmasi WhatsApp, perlindungan data pribadi bagi pemanggil tak terverifikasi, serta cetak PDF (`@media print`).
- **Halaman Legal & Kontak**: `/contact`, `/privacy-policy`, dan `/terms-of-service` dengan email dukungan dinamis dari `store_settings.support_email`.
- **Dashboard Admin (`/admin`)**: Adaptif desktop & mobile (kartu mobile di semua tab: Pesanan, Katalog, Voucher, Keuangan, dan User Management), upload gambar produk langsung ke bucket `catalog-assets`, verifikasi bukti bayar, ekspor CSV aman dari formula injection, pengaturan toko/WA/pembayaran, dan manajemen pengguna/reset password.
- **Keamanan & Autentikasi**: Login email/password dan Google OAuth murni melalui Supabase Auth (tanpa mode demo/preview). Peran `admin` dibaca langsung dari `public.profiles`. Dilengkapi rate limiting pada endpoint publik dan penutupan modal dengan tombol `Escape` & klik luar.

## Struktur Modul Supabase (`src/lib/supabase/`)

- `client.ts` / `server.ts` — Inisialisasi klien browser & server (public, user-scoped JWT, dan admin secret).
- `shared.ts` — Helper validasi dan normalisasi baris tabel.
- `settings.ts` — Baca/simpan `store_settings` (termasuk `support_email`).
- `items.ts` — CRUD katalog & `fetchSupabaseItemBySlug`.
- `vouchers.ts` — CRUD & pencarian voucher.
- `orders.ts` — Checkout atomik, rollback stok/voucher, kedaluwarsa otomatis, status, & bukti bayar.
- `users.ts` — Manajemen pengguna Auth Admin & permintaan reset password.
- `sync.ts` — *Barrel export* tunggal agar seluruh route API tetap ringkas.

## Pengaturan Supabase & Environment

1. Buat proyek Supabase, lalu jalankan `supabase/schema.sql` melalui **SQL Editor** (termasuk kolom `support_email`, trigger `handle_new_user()`, serta RPC stok dan kuota voucher atomik).
2. Pastikan bucket Storage `payment-proofs` (privat) dan `catalog-assets` (publik) tersedia.
3. Jadikan akun Anda sebagai admin:
   ```sql
   update public.profiles set role = 'admin' where id = '<USER_UUID>';
   ```
4. Salin `.env.example` ke `.env.local` (atau atur Environment Variables di hosting/Vercel):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
   - `SUPABASE_SECRET_KEY` (`sb_secret_...`, khusus sisi server — wajib untuk operasi tulis & Admin)
   - `SESSION_SECRET` (string acak panjang untuk tanda tangan cookie sesi)
   - Opsional: `APP_URL`, `DUITKU_MERCHANT_CODE`, `DUITKU_API_KEY`, `DUITKU_ENV`

> Aplikasi tidak lagi memakai mode demo atau data dummy fallback. Tanpa `SUPABASE_SECRET_KEY`, route tulis mengembalikan pesan `503` secara eksplisit.

## Menjalankan Lokal & Pengujian

```bash
npm install
npm run dev      # server pengembangan (port 3000)
npm test         # unit test kalkulasi diskon & voucher
npm run lint     # pemeriksaan ESLint
npm run build    # build produksi Next.js
```
