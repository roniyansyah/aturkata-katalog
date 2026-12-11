Berikut perbaikan **Arsitektur Sistem & Alur Kerja Pengembangan** untuk **`aturkata.my.id/katalog`** yang menyatukan seluruh keputusan kita—termasuk **uji coba database lokal menggunakan PostgreSQL + DBeaver** sebelum diterapkan ke Supabase, serta alur kerja **Google AI Studio → Lokal (VS Code / DBeaver) → GitHub (`dev` & `main`) → Vercel + Supabase**.

---

## 1. Alur Kerja Pengembangan (Workflow & CI/CD)

Alur ini disusun agar perancangan database, penulisan kode, pengujian pembayaran *Sandbox*, dan rilis *Production* berjalan bertahap tanpa saling merusak data maupun kode yang sudah stabil.

1. **Google AI Studio (Generator & Asisten Kode)**
* Tempat menyusun dan men-*generate* kode atau skrip SQL per modul (skema DB, *checkout* Duitku, *webhook* & *invoice*, dashboard admin, voucher/riwayat, hingga ekspor CSV & *invoice* manual).


* Hasil kode/skrip disalin ke workspace lokal untuk diuji dan dirapikan.




2. **Uji Coba Database Lokal — PostgreSQL + DBeaver (Opsional / Awal DB)**
* Digunakan untuk merancang dan menguji struktur tabel, relasi, *index*, serta *query* rekap secara visual di **DBeaver** pada lingkungan Linux lokal sebelum menyentuh proyek Supabase.


* Catatan penting: bagian yang bergantung pada ekosistem Supabase (seperti relasi ke `auth.users` dan *Row Level Security* / RLS) tetap diuji dan dijalankan langsung di **Supabase** karena skema `auth` dan *role* bawaan Supabase tidak sama persis dengan PostgreSQL lokal standar.


* File skrip SQL/migrasi disimpan ke folder proyek lokal agar ikut tercatat di Git.




3. **Repository Lokal — VS Code + Git (Pusat Kendali Kode)**
* Berada di folder lokal (`/media/roni/Local Disk/www/00-Github_aturkata.katalog`).


* Tempat menyalin hasil dari Google AI Studio, menyimpan file SQL/kode, menguji di lokal, lalu menjalankan `git add`, `git commit`, dan `git push`.




4. **GitHub Branch `dev` (Pengembangan & Pengujian Sandbox)**
* Cabang aktif sehari-hari untuk merakit fitur dan menguji pembayaran menggunakan **Duitku Sandbox** serta database **Supabase Dev**.


* Setiap *push* ke `dev` memicu *Preview Deployment* di Vercel sehingga *webhook* Duitku dapat diuji langsung lewat URL publik tanpa perlu *tunneling* tambahan.




5. **GitHub Branch `main` (Production & Live)**
* Cabang khusus versi stabil untuk pelanggan nyata.


* Hanya menerima perubahan hasil *merge* (misalnya lewat *Pull Request*) dari `dev` setelah dipastikan aman.


* Setiap *merge* ke `main` memicu *Production Deployment* ke domain utama dengan kredensial **Duitku Live** dan database **Supabase Prod**.





---

## 2. Pembagian Arsitektur Sistem

Pada arsitektur **Next.js (App Router) + Supabase + Vercel** (dengan dukungan uji skema di **PostgreSQL Lokal + DBeaver**), pembagian perannya sebagai berikut:

| Lapisan | Teknologi & Alat | Tanggung Jawab Utama |
| --- | --- | --- |
| **Frontend** | **Next.js (App Router)** di **Vercel** | Menangani antarmuka katalog & *checkout* (`/katalog`), halaman pembayaran & *invoice* dinamis (`/invoice/[invoice_number]`), akun/riwayat transaksi pelanggan, dan dashboard admin (`/admin`).

 |
| **Backend** | **Next.js Route Handlers / API Routes** di **Vercel** | Berada di proyek Next.js yang sama (seperti `/api/checkout`, validasi voucher, dan `/api/webhook/duitku`) serta proteksi rute admin. Menangani validasi harga & promo di server, pemanggilan API Duitku, validasi *signature* webhook, *idempotency*, dan kunci rahasia (`SUPABASE_SERVICE_ROLE_KEY`, `DUITKU_API_KEY`).

 |
| **Database & Auth** | **Supabase (PostgreSQL)** | Menyimpan data relasional (`profiles`, `items`, `vouchers`, `orders`, `order_items`, `payment_logs`), **Supabase Auth**, dan **Row Level Security (RLS)**; tidak disimpan di Vercel.

 |
| **Uji Skema Lokal** | **PostgreSQL Lokal + DBeaver** | Tempat menguji struktur tabel, relasi, dan *query* secara lokal sebelum skrip `.sql` di-*commit* ke Git dan dijalankan ke Supabase.

 |

---

## 3. Pemisahan Lingkungan (Environment Isolation)

Untuk menjaga agar data uji coba skema maupun transaksi simulasi tidak tercampur dengan data produksi asli:

* **Database Lokal vs. Supabase Dev vs. Supabase Prod:**
* **PostgreSQL Lokal + DBeaver:** Khusus eksperimen & uji struktur skema/query awal di mesin lokal.
* **Supabase Dev:** Digunakan bersama *branch* `dev` untuk pengujian fitur dan simulasi pembayaran *Sandbox*.


* **Supabase Prod:** Digunakan bersama *branch* `main` untuk data pelanggan dan transaksi riil.




* **Payment Gateway Duitku:**
* **Sandbox:** Dipasang pada *Environment Variables* *scope* **Preview** (`dev`) di Vercel.


* **Production / Live:** Dipasang pada *Environment Variables* *scope* **Production** (`main`) di Vercel setelah verifikasi *merchant* aktif.




* **Keamanan Kunci Rahasia:**
* Kunci rahasia disimpan hanya di `.env.local` (lokal) dan *Environment Variables* Vercel—tidak pernah di-*commit* ke repositori GitHub.





Apakah susunan ini sudah sesuai dengan alur kerja yang Anda inginkan, atau ada bagian yang ingin Anda sesuaikan lagi?