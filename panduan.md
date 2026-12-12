# Panduan Setup Auth dengan Google & Koneksi Database Supabase (`Katalog Aturkata`)

Dokumen ini berisi panduan langkah demi langkah untuk mengaktifkan **Sign in with Google** melalui Supabase Auth serta penjelasan status koneksi database PostgreSQL Supabase saat ini.

---

## Bagian 1: Panduan Membuat Auth dengan Google (Google OAuth + Supabase)

Aplikasi ini sudah memiliki alur login & daftar dengan Google di `AuthModal` dan halaman penerima redirect `/auth/callback`. Agar tombol **Lanjutkan dengan Google** berjalan langsung dengan akun Google asli (bukan fallback pratinjau), ikuti 4 langkah berikut:

### Langkah 1: Buat OAuth Credentials di Google Cloud Console
1. Buka **[Google Cloud Console](https://console.cloud.google.com/)**, lalu pilih atau buat proyek baru (misalnya `Aturkata Katalog`).
2. Masuk ke menu **APIs & Services > OAuth consent screen**:
   - Pilih **External**, lalu klik **Create**.
   - Isi **App name**: `Katalog Aturkata`
   - Isi **User support email** dan **Developer contact information** dengan email Gmail Anda.
   - Pada bagian **Authorized domains**, tambahkan `aturkata.my.id` dan `supabase.co`.
   - Simpan (Save and Continue). Jika status masih *Testing*, tambahkan email uji coba Anda di **Test users**, atau klik **Publish App** agar semua akun Google publik bisa login.
3. Masuk ke menu **APIs & Services > Credentials > + CREATE CREDENTIALS > OAuth client ID**:
   - **Application type**: pilih `Web application`.
   - **Name**: `Supabase Google Auth - Aturkata`.
   - **Authorized JavaScript origins**, tambahkan:
     - `https://katalog.aturkata.my.id`
     - `https://aturkata.my.id`
     - `http://localhost:3000`
     - *(Opsional untuk preview)* URL preview AI Studio / Vercel Preview Anda.
   - **Authorized redirect URIs**, masukkan Callback URL milik Supabase project Anda:
     - **Supabase Dev (`aturkata-dev`)**:
       `https://uehltqqumzksweibqwud.supabase.co/auth/v1/callback`
     - **Supabase Main/Prod (`aturkata-main`)**:
       `https://hhgdniinaopmpldmhojg.supabase.co/auth/v1/callback`
   - Klik **Create**, lalu salin **Client ID** dan **Client Secret**.

---

### Langkah 2: Aktifkan Provider Google di Supabase Dashboard
1. Buka **[Supabase Dashboard](https://supabase.com/dashboard/)** dan pilih project (`aturkata-dev` untuk uji coba atau `aturkata-main` untuk produksi).
2. Masuk ke menu **Authentication > Sign In / Providers** (atau **Providers**).
3. Cari **Google**, lalu aktifkan toggle **Enable Sign in with Google**.
4. Tempel **Client ID** dan **Client Secret** dari Google Cloud Console pada langkah 1.
5. Klik **Save**.

---

### Langkah 3: Atur URL Redirect di Supabase Authentication
1. Masih di **Supabase Dashboard > Authentication > URL Configuration**:
2. Isi **Site URL**:
   - Untuk produksi: `https://katalog.aturkata.my.id`
   - Untuk uji coba lokal/preview: isi dengan URL preview aktif atau `http://localhost:3000`
3. Pada bagian **Redirect URLs**, klik **Add URL** dan daftarkan semua alamat callback aplikasi Anda:
   - `https://katalog.aturkata.my.id/auth/callback`
   - `https://ais-dev-js4wvuiruboz2iqd2bdvto-415689455091.asia-east1.run.app/auth/callback`
   - `https://ais-pre-js4wvuiruboz2iqd2bdvto-415689455091.asia-east1.run.app/auth/callback`
   - `http://localhost:3000/auth/callback`
4. Klik **Save**.

---

### Langkah 4: Pengujian Alur Login Google di Aplikasi
1. Pastikan variabel environment berikut terpasang di `.env.local` (dan Vercel Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
2. Klik ikon **Akun** di header → pilih **Masuk** atau **Daftar** → klik **Lanjutkan dengan Google**.
3. Anda akan diarahkan ke halaman pilihan akun Google → kembali ke `/auth/callback` → sistem memverifikasi token lewat `/api/auth` (`mode: "google-callback"`) dan membuat sesi login aktif.
4. Setelah masuk, menu header berubah menjadi **Profil**, dan akun Google tersebut otomatis tercatat di **Dashboard Admin > User Management**.

> **Catatan:** Selama provider Google belum diaktifkan di Supabase Dashboard, tombol Google di form Masuk/Daftar tetap bisa diuji menggunakan mode pratinjau agar alur UI & sesi tidak terblokir.

---

## Bagian 2: Panduan Config Supabase Lengkap & Status Koneksi Database

### 1. Status Koneksi Database Saat Ini
Saat ini koneksi environment publik ke Supabase (`https://uehltqqumzksweibqwud.supabase.co`) **sudah terpasang**, **tetapi database PostgreSQL belum aktif menyimpan data aplikasi** karena:
1. **Tabel belum dibuat di Supabase (`PGRST205`)**: Skrip `supabase/schema.sql` belum dijalankan di **SQL Editor** Supabase sehingga tabel `items`, `vouchers`, `orders`, `order_items`, `payment_logs`, `store_settings`, `profiles`, dan `password_reset_requests` belum tersedia di database.
2. **Kunci rahasia server belum terpasang**: `SUPABASE_SECRET_KEY` (atau `SUPABASE_SERVICE_ROLE_KEY`) belum ada di `.env.local`, padahal penulisan data dari backend server membutuhkan kunci rahasia ini.
3. **Cakupan sinkronisasi saat ini**: Baru modul **Katalog (`items`)** dan **Pengaturan Toko (`store_settings`)** yang membaca/menulis ke Supabase ketika tabel & `SUPABASE_SECRET_KEY` aktif. Modul lainnya (**Voucher**, **Pesanan**, **Daftar Pengguna**, dan **Permintaan Reset Password**) sementara masih disimpan pada **fallback database lokal server** (`/tmp/aturkata-katalog-db-v1.json`) agar semua fitur aplikasi tetap berjalan normal selama masa pratinjau.

---

### 2. Langkah Config Supabase Dari Awal Sampai Siap Pakai

#### A. Ambil Project URL & API Keys di Dashboard Supabase
1. Login ke **[Supabase Dashboard](https://supabase.com/dashboard/)** dan pilih proyek Anda (`aturkata-dev` untuk preview/dev atau `aturkata-main` untuk produksi).
2. Buka menu **Project Settings > API Keys** (atau **Settings > Data API & API Keys**).
3. Catat 3 nilai berikut:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
     - Contoh Dev: `https://uehltqqumzksweibqwud.supabase.co`
     - Contoh Prod: `https://hhgdniinaopmpldmhojg.supabase.co`
   - **Publishable Key** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, diawali `sb_publishable_...`)
   - **Secret Key** (`SUPABASE_SECRET_KEY`, diawali `sb_secret_...`) — **JANGAN** pernah dimasukkan ke file client atau di-commit ke Git!

#### B. Pasang Environment Variables (`.env.local` & Vercel)
1. **Untuk pengembangan / AI Studio (`.env.local`):**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://uehltqqumzksweibqwud.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_-kAQkYF5tebKxmjXUpNRGg_lovGPIZu
   SUPABASE_SECRET_KEY=sb_secret_xxxxxxxxxxxxxxxxxxxxxxxxx
   ```
   *(Opsional untuk Duitku Payment Gateway: tambahkan `DUITKU_MERCHANT_CODE`, `DUITKU_API_KEY`, dan `DUITKU_ENV=sandbox` atau `production`)*

2. **Untuk Deployment Vercel:**
   - Masuk ke proyek Vercel Anda → **Settings > Environment Variables**.
   - Tambahkan variabel yang sama untuk scope **Preview** (cabang `dev` menggunakan proyek `aturkata-dev`) dan **Production** (cabang `main` menggunakan proyek `aturkata-main`).

#### C. Jalankan Skema Database (`supabase/schema.sql`)
1. Buka **Supabase Dashboard > SQL Editor > + New query**.
2. Salin seluruh isi file `supabase/schema.sql` dari repositori ini lalu tempel ke editor.
3. Klik **Run** (Ctrl+Enter / Cmd+Enter) dan pastikan muncul status `Success`.
4. Verifikasi di **Table Editor** bahwa semua tabel telah terbuat:
   - `profiles`
   - `items`
   - `vouchers`
   - `orders`
   - `order_items`
   - `payment_logs`
   - `store_settings`
   - `password_reset_requests`
5. Verifikasi di **Storage** bahwa 2 bucket berikut sudah ada:
   - `catalog-assets` (Public)
   - `payment-proofs` (Private)

#### D. Daftarkan & Jadikan Akun Pribadi Sebagai Admin
1. Daftar akun melalui aplikasi atau lewat **Supabase Dashboard > Authentication > Users > Add user** (dengan email dan password Anda).
2. Untuk menjadikan akun sebagai Admin di database Supabase, jalankan query berikut di **SQL Editor**:
   ```sql
   insert into public.profiles (id, full_name, role)
   select id, coalesce(raw_user_meta_data->>'full_name', email), 'admin'
   from auth.users
   where email = 'email_admin_anda@domain.com'
   on conflict (id) do update set role = 'admin';
   ```
3. Atau melalui menu **Dashboard Admin > User Management**, Anda juga dapat mengubah role akun mana saja menjadi `Admin` atau `User`.

#### E. Ringkasan Troubleshooting Umum
- **Error `PGRST205: Could not find the table ...`**: File `supabase/schema.sql` belum dijalankan di SQL Editor pada project Supabase yang sedang terhubung.
- **Data katalog/pengaturan tidak tersimpan ke Supabase**: Pastikan `SUPABASE_SECRET_KEY` (bukan Publishable Key) terpasang di `.env.local` atau Vercel Environment Variables, lalu restart server.
- **Error redirect saat klik Login Google**: Pastikan alamat `https://<domain-anda>/auth/callback` sudah masuk ke daftar **Redirect URLs** di **Supabase > Authentication > URL Configuration** dan `https://<project-ref>.supabase.co/auth/v1/callback` sudah ada di Google Cloud Console.

