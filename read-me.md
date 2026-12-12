# aturkata-katalog
Pekerjaan yang belum rampung yaitu
* integrasi database di supabase.
* integrasi vercel sepertinya ada bagian yang belum pas tapi belum ketemu.
* Google Auth dari google cloud bukan firebase itu sepertinya salah di bagian setting teknisnya.
* Menu Admin dan beberapa menu lainnya agak kurang singkron
* Jadi perbaiki dulu databasenya sehingga itu bisa deploy dengan baik, apakah perlu migrasi?
## untuk mengecek kunjungi katalog.aturkata.my.id 



Supabase
nama: aturkata-main
pass: WQRziUZQWoX7Qbfx
NEXT_PUBLIC_SUPABASE_URL=https://hhgdniinaopmpldmhojg.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_yQtSmPsLOxv__rlNQrPGRw_F7R5n1rd

Supabase - INI YANG DIPAKAI SAAT INI
name: aturkata-dev
pass: gbUGOVJzqZbrQShT
NEXT_PUBLIC_SUPABASE_URL=https://uehltqqumzksweibqwud.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_-kAQkYF5tebKxmjXUpNRGg_lovGPIZu





# Mantap! GitHub, Vercel, dan kunci Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, serta `SUPABASE_SECRET_KEY`) sudah siap.

Berikut langkah-langkah untuk **menyiapkan database Supabase (`supabase/schema.sql`) dan akun Admin** terlebih dahulu sebelum kita mulai men-*generate* kode aplikasi Next.js di Google AI Studio:

1. **Pastikan Environment Variables di Vercel sudah terpasang:**
* Masuk ke proyek kamu di Vercel → **Settings > Environment Variables**.
* Simpan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (atau `NEXT_PUBLIC_SUPABASE_ANON_KEY`), dan `SUPABASE_SECRET_KEY` (atau `SUPABASE_SERVICE_ROLE_KEY`) untuk *scope* **Preview** (`dev`) dan **Production** (`main`).

* *Verifikasi:* Ketiga variabel tercatat di daftar *Environment Variables* Vercel dengan ikon gembok/tersembunyi pada kunci rahasia.


2. **Jalankan Skema Database (`supabase/schema.sql`) di SQL Editor Supabase:**
* Kita akan menyusun `supabase/schema.sql` terlebih dahulu (mencakup tabel `profiles`, `items`, `vouchers` dengan cakupan `all`/`goods`/`service`/`specific_items`, `orders`, `order_items`, `payment_logs`, `store_settings`, fungsi stok atomik, *Row Level Security* / RLS, serta *bucket* Storage `payment-proofs` & `catalog-images`).

* Setelah file SQL-nya jadi, kamu tinggal salin dan jalankan di **Supabase Dashboard > SQL Editor > New query > Run**.

* *Verifikasi:* Semua tabel muncul di **Table Editor** Supabase dan kedua *bucket* muncul di **Storage**.

3. **Daftarkan & Tandai Akun Admin Pertama:**
* Buat akun pribadimu lewat **Supabase Dashboard > Authentication > Users > Add user** (dengan email dan password yang akan kamu pakai login sebagai admin).

* Ubah kolom `role` milik akun tersebut menjadi `'admin'` pada tabel `profiles` (atau jalankan perintah `UPDATE public.profiles SET role = 'admin' WHERE email = 'emailmu@domain.com';` di SQL Editor).

* *Verifikasi:* Di tabel `profiles`, baris akunmu memiliki nilai `role = admin`.

4. **Generate Kode Next.js per Modul & Push ke Cabang `dev`:**
* Setelah database siap, kita generate kode aplikasi Next.js (App Router, TypeScript strict, Tailwind CSS) secara bertahap mulai dari kerangka proyek + klien Supabase (`lib/supabase/`), lalu halaman Katalog & Checkout (`/katalog`), Invoice & Upload Bukti Bayar (`/invoice/[invoice_number]`), Dashboard Admin (`/admin`), hingga modul opsional Duitku (`lib/payments/duitku.ts`).


* *Push* ke cabang `dev` di GitHub untuk memicu *Preview Deployment* otomatis di Vercel.