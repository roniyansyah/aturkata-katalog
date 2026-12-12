# AturKata Katalog

Aplikasi **Katalog Barang & Jasa Freelancer** berbasis Next.js (App Router), TypeScript, Tailwind CSS, dan Supabase.

## Fitur Utama

- **Katalog Publik (`/katalog`)**: Pencarian real-time, filter tipe (`Barang` / `Jasa`) & kategori, harga coret dengan persentase diskon otomatis, modal detail, serta keranjang & *guest checkout* atau akun pelanggan.
- **Aturan Voucher Bertarget**: Mendukung cakupan `all`, `goods`, `service`, dan `specific_items` dengan kalkulasi potongan di sisi server berdasarkan subtotal item yang memenuhi syarat.
- **Halaman Tagihan & Bukti Bayar (`/invoice/[invoice_number]`)**: Countdown kedaluwarsa invoice, salin rekening bank/QRIS, kompresi gambar client sebelum unggah bukti bayar, tombol konfirmasi WhatsApp sesuai template & nomor khusus admin, serta cetak PDF (`@media print`).
- **Pembayaran Modular (Manual + Duitku)**: Pembayaran manual selalu aktif; modul Duitku dapat dinyalakan/dimatikan dari Dashboard Admin dengan *graceful fallback*.
- **Dashboard Admin (`/admin`)**: Kelola pesanan & verifikasi bukti bayar, CRUD katalog, CRUD voucher bertarget, laporan keuangan + ekspor CSV, dan pengaturan toko/WA/payment.

## Pengaturan Supabase & Vercel

1. Buat proyek Supabase untuk lingkungan **Dev** dan **Prod**, lalu jalankan skrip `supabase/schema.sql` melalui **SQL Editor** di dashboard Supabase.
2. Untuk menetapkan akun sebagai admin, ubah kolom `role` pada tabel `profiles`:
   ```sql
   update public.profiles set role = 'admin' where id = '<USER_UUID>';
   ```
3. Salin `.env.example` ke `.env.local` (atau atur Environment Variables di Vercel untuk scope `Preview` cabang `dev` dan `Production` cabang `main`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
   - `SUPABASE_SECRET_KEY` (`sb_secret_...`, khusus sisi server)
   - Opsional: `DUITKU_MERCHANT_CODE`, `DUITKU_API_KEY`, `DUITKU_ENV`
4. Tanpa variabel environment di atas, aplikasi berjalan aman menggunakan data *seed* pratinjau bawaan.

## Menjalankan Lokal

```bash
npm install
npm run dev
```
