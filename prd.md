Berikut adalah pembaruan **PRD Versi 3.1** yang menambahkan detail **pengaturan WhatsApp konfirmasi pembayaran oleh admin** (termasuk template pesan & nomor WA tujuan yang tampil pada halaman *invoice* user) serta **aturan cakupan voucher khusus (`all`, `goods`, `service`, atau item tertentu)** beserta validasi saat *checkout*.

---

# Product Requirements Document (PRD): Katalog Barang & Jasa Freelancer (`aturkata.my.id/katalog`)

**Versi Dokumen:** 3.1 (Detailed UI/UX + Admin WA & Targeted Voucher Rules + Security + Modular Payment)

**Target Domain & Rute Utama:** `aturkata.my.id/katalog`

**Stack Inti:** Next.js 14/15 (App Router), TypeScript (`strict`), Tailwind CSS, Lucide Icons, Supabase (PostgreSQL, Auth, Storage, RLS), Vercel

---

## 1. Ringkasan Produk & Tujuan

Aplikasi web **Fullstack Katalog Barang & Jasa Freelancer Pribadi** (`aturkata.my.id/katalog`) dirancang untuk menyajikan katalog produk fisik/digital (`goods`) dan layanan jasa (`service`), memproses pesanan pelanggan (*guest checkout* maupun dengan akun login), mendukung pembayaran manual (transfer bank / QRIS / e-wallet + konfirmasi WhatsApp + unggah bukti bayar oleh user atau admin) serta modul *payment gateway* otomatis (Duitku) yang dapat diaktifkan/dinonaktifkan secara modular, dan menyediakan **Dashboard Admin** lengkap untuk mengelola katalog, voucher (termasuk pembatasan tipe/item tertentu), pesanan/bukti bayar, laporan keuangan, serta pengaturan toko & WhatsApp konfirmasi.

### Tujuan Utama

1. Menyediakan katalog yang bersih, cepat, dan responsif (*mobile-first*) dengan dukungan harga coret, persentase diskon otomatis, filter kategori/tipe, serta pencarian.
2. Mempermudah *checkout* tanpa hambatan (*guest* atau login opsional) dengan validasi harga, stok, cakupan item, dan kode voucher di sisi *server*.
3. Memberikan fleksibilitas pembayaran:
* **Pembayaran Manual:** Instruksi transfer rekening/QRIS, unggah bukti transfer mandiri oleh pembeli maupun oleh admin, serta tombol konfirmasi WhatsApp terformat sesuai pengaturan admin.
* **Pembayaran Otomatis Modular (Duitku):** Bisa diaktifkan atau dinonaktifkan kapan saja tanpa memutus alur pembayaran manual.


4. Menjaga alur kerja pengembangan yang ringkas dan terisolasi: **Google AI Studio → GitHub (`dev` & `main`) → Vercel + Supabase** (tanpa PostgreSQL lokal atau DBeaver).

---

## 2. Alur Kerja Pengembangan & Lingkungan (Workflow & Environments)

### 2.1 Alur Kerja End-to-End

1. **Google AI Studio:** Menyusun, men-*generate*, dan memperbaiki kode aplikasi Next.js serta skrip SQL (`supabase/schema.sql`) secara bertahap per modul.
2. **GitHub (`dev` & `main`):** Menyimpan kode aplikasi dan file SQL (`supabase/schema.sql`). Cabang `dev` digunakan untuk pengembangan & pengujian *Sandbox/Preview*, sedangkan cabang `main` khusus untuk rilis *Production/Live*.
3. **Supabase (Database, Auth, Storage, & RLS):** Skrip SQL dijalankan langsung melalui **SQL Editor** di dashboard Supabase (termasuk relasi ke `auth.users`, kebijakan RLS, serta *bucket* Storage untuk bukti pembayaran & gambar katalog).
4. **Vercel (Hosting & Auto-Deploy):** Terhubung langsung ke GitHub untuk melakukan *build* dan *deploy* otomatis saat terjadi *push* atau *merge*, dengan *Environment Variables* diatur sesuai *scope* (`Preview` untuk `dev`, `Production` untuk `main`).

### 2.2 Pemisahan Lingkungan (Environment Isolation)

| Lapisan / Komponen | Lingkungan Uji / Preview (`dev`) | Lingkungan Produksi (`main`) |
| --- | --- | --- |
| **Git Branch** | `dev` | `main` |
| **Vercel Deployment** | *Preview Deployment* (otomatis saat *push* ke `dev`) | *Production Deployment* (`aturkata.my.id/katalog`) |
| **Supabase Project** | **Supabase Dev** (Database, Auth, Storage terpisah) | **Supabase Prod** (Database, Auth, Storage terpisah) |
| **Modul Duitku** | Mode *Sandbox* (`DUITKU_ENV=sandbox`) — opsional aktif/nonaktif | Mode *Production / Live* (`DUITKU_ENV=production`) — opsional aktif/nonaktif |
| **Kunci Rahasia** | *Env Vars* Vercel (*Preview*) — **tidak pernah di-commit ke Git** | *Env Vars* Vercel (*Production*) — **tidak pernah di-commit ke Git** |

---

## 3. Arsitektur Teknis, Keamanan & Penguatan Sistem

### 3.1 Pembagian Tanggung Jawab Lapisan

| Lapisan | Teknologi & Alat | Tanggung Jawab Utama |
| --- | --- | --- |
| **Frontend** | **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide Icons** di **Vercel** | Antarmuka katalog & *checkout* (`/katalog`), halaman *invoice* & unggah bukti bayar (`/invoice/[invoice_number]`), riwayat pesanan pelanggan, dan dashboard admin (`/admin`). |
| **Backend (Route Handlers)** | **Next.js Route Handlers** di **Vercel** | Endpoint `/api/checkout`, validasi voucher (termasuk cakupan tipe/item) & kalkulasi harga di *server*, pengurangan/pengembalian stok atomik, unggah bukti bayar tervalidasi, serta modul *gateway* (`/api/payment/duitku/create` & `/api/webhook/duitku`) dengan verifikasi *signature* dan *idempotency*. |
| **Database, Auth & Storage** | **Supabase** | Penyimpanan data (`profiles`, `items`, `vouchers`, `orders`, `order_items`, `payment_logs`, `store_settings`), **Supabase Auth**, **Row Level Security (RLS)**, dan **Supabase Storage**. |

### 3.2 Desain Modular Payment Gateway (Duitku Toggle)

* **Kontrol Berlapis:**
* *Feature flag* `duitku_enabled: boolean` di tabel `store_settings` memungkinkan admin menyalakan atau mematikan pembayaran otomatis Duitku langsung dari Dashboard Admin tanpa *redeploy*.
* Jika variabel lingkungan Duitku (`DUITKU_MERCHANT_CODE`, `DUITKU_API_KEY`) belum tersedia, sistem menyembunyikan opsi Duitku secara otomatis (*graceful fallback* ke pembayaran manual).


* **Isolasi Modul:** Seluruh logika pembuatan transaksi dan *webhook/callback* Duitku ditempatkan pada `lib/payments/duitku.ts` dan route terkait agar modular dan mudah dipelihara.

### 3.3 Keamanan Unggah Bukti Pembayaran & Kompresi Gambar Client

* **Validasi Akses Guest Upload Bukti Bayar:** Karena *checkout* bisa dilakukan tanpa login, proses unggah bukti bayar oleh pembeli wajib memverifikasi kepemilikan tagihan melalui **token akses unik pada URL *invoice*** (misalnya `/invoice/INV-20261212-XXXX?t=<access_token>`) dan/atau **4 digit terakhir nomor WhatsApp pembeli**, sehingga pihak yang hanya menebak nomor *invoice* tidak dapat menimpa bukti pembayaran orang lain.
* **Validasi File di Server:** Membatasi tipe MIME (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) dan ukuran maksimal file (misalnya 5 MB), serta menyimpan file di *bucket* privat/terkontrol Supabase Storage.
* **Kompresi Gambar di Sisi Client Sebelum Upload:** Sebelum mengunggah foto/screenshot bukti bayar dari browser/ponsel, *client* melakukan kompresi ringan otomatis (konversi ke JPEG/WebP dengan lebar maksimal ~1280px dan target kualitas seimbang) agar unggahan cepat di jaringan seluler dan menghemat kuota *storage*.

### 3.4 Aturan Voucher Bertarget & Kalkulasi di Sisi Server

* Voucher mendukung cakupan target (`voucher_scope`):
* `all`: Berlaku untuk seluruh item di keranjang.
* `goods`: Khusus hanya untuk item bertipe **Barang (`goods`)**.
* `service`: Khusus hanya untuk item bertipe **Jasa (`service`)**.
* `specific_items` (opsional/terstruktur): Khusus hanya untuk daftar `item_id` tertentu yang dipilih admin.


* **Perhitungan Potongan:** Potongan dihitung di *server* berdasarkan **subtotal item yang memenuhi syarat (eligible subtotal)** saja (bukan seluruh keranjang jika voucher hanya berlaku untuk `goods`, `service`, atau item tertentu). Jika keranjang tidak mengandung item yang sesuai dengan cakupan voucher, sistem menolak voucher dengan pesan yang jelas (contoh: *"Voucher ini hanya berlaku untuk produk Barang"* atau *"Voucher ini hanya berlaku untuk layanan Jasa"*).

### 3.5 Pengurangan Stok Otomatis & Anti-Race Condition

* Untuk item bertipe `goods` yang memakai pelacakan stok, sistem melakukan pengecekan dan pengurangan stok secara atomik di *server* (menggunakan transaksi/RPC PostgreSQL) saat *checkout* (atau saat status menjadi `paid` sesuai aturan stok) guna mencegah *overselling* akibat pesanan bersamaan.
* Jika pesanan dibatalkan (`cancelled`) atau kedaluwarsa (*expired*) sebelum dibayar, stok yang sempat dicadangkan dikembalikan secara otomatis.

### 3.6 Audit Trail & Pengaturan Kedaluwarsa Invoice (Auto-Expire)

* **Audit Trail Status Pembayaran:** Setiap perubahan status pembayaran (`unpaid` → `paid` / `cancelled` / `expired`) dan pengunggahan bukti bayar dicatat di `payment_logs` beserta sumber/aktor (`webhook_duitku`, `admin:<user_id>`, atau `customer`), waktu kejadian, dan catatan/payload ringkas untuk keperluan rekonsiliasi keuangan.
* **Auto-Expire Invoice:** Sistem mendukung batas waktu pembayaran (dapat dikonfigurasi di `store_settings`, misalnya 24 jam untuk pembayaran manual atau sesuai batas waktu Duitku). Tagihan yang melewati batas waktu saat masih `unpaid` dapat ditandai `expired`/`cancelled` agar stok barang kembali tersedia.

### 3.7 Environment Variables, Fallback Mock Data & Struktur Folder

* **Env Publik:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
* **Env Rahasia Server:** `SUPABASE_SERVICE_ROLE_KEY`, serta opsional `DUITKU_MERCHANT_CODE`, `DUITKU_API_KEY`, `DUITKU_ENV`.
* **Fallback Mock Data:** Jika env Supabase belum diisi, aplikasi tetap bisa di-*render* dan di-*preview* tanpa *error* menggunakan data *mock* aman.

```text
├── app/
│   ├── katalog/
│   ├── invoice/[invoice_number]/
│   ├── admin/
│   └── api/
│       ├── checkout/
│       ├── orders/[invoice_number]/proof/
│       └── webhook/duitku/
├── components/
│   ├── catalog/
│   ├── checkout/
│   ├── invoice/
│   └── admin/
├── lib/
│   ├── supabase/
│   ├── payments/
│   │   └── duitku.ts
│   └── image-compress.ts
├── types/
├── supabase/
│   └── schema.sql
└── README.md

```

---

## 4. Spesifikasi UI/UX & Alur Tampilan Sisi User (Publik)

Desain antarmuka publik menggunakan pendekatan **bersih, modern, kontras nyaman, dan *mobile-first*** dengan palet netral (latar putih/abu lembut, teks gelap terbaca jelas, aksen *primary* tegas untuk CTA utama, serta *badge* status semantik).

### 4.1 Halaman Katalog (`/katalog`)

* **Top Bar / Header:**
* Logo & nama brand (`aturkata` / Katalog Freelancer), tautan navigasi ringkas (*Katalog*, *Riwayat Pesanan* jika login / cek *invoice*, *Admin* jika `role === 'admin'`), serta tombol **Keranjang** dengan *badge* jumlah item aktif.


* **Hero & Filter Bar:**
* Judul singkat & deskripsi nilai jual (barang & jasa).
* *Search input* dengan *debounce* untuk mencari nama/deskripsi barang atau jasa.
* *Segmented filter* tipe: `Semua`, `Barang`, `Jasa`, ditambah *pill* kategori dinamis.


* **Grid Katalog Item:**
* Responsif: 1 kolom di ponsel, 2 kolom di tablet, 3–4 kolom di desktop.
* **Kartu Item:**
* Thumbnail gambar (rasio seragam, *object-cover*) + *badge* tipe (`Barang` / `Jasa`) dan *badge* diskon otomatis (contoh: `-25%` jika `sale_price < base_price`).
* Nama item, ringkasan deskripsi (maks. 2–3 baris), dan informasi stok/ketersediaan (misalnya `Stok: 12` untuk barang atau `Tersedia` / `Slot Terbatas` untuk jasa).
* Blok harga: **Harga Jual (`sale_price`)** menonjol dan **Harga Coret (`base_price`)** berformat *strikethrough* di samping/bawahnya.
* Tombol **Detail** dan tombol **+ Keranjang** (nonaktif/*disabled* dengan label `Habis` jika stok barang `0`).




* **Modal / Drawer Detail Item:**
* Menampilkan gambar lebih besar, deskripsi lengkap, ketentuan/estimasi pengerjaan (khusus jasa) atau spesifikasi/stok (khusus barang), serta tombol tambah ke keranjang.



### 4.2 Drawer / Halaman Keranjang & Checkout

* **Daftar Item di Keranjang:**
* Tombol tambah/kurang kuantitas (`+` / `-`) dengan batas stok item, tombol hapus item, dan *badge* tipe item (`Barang` / `Jasa`) agar pembeli mudah mengenali kelayakan voucher.


* **Form Data Pembeli:**
* *Banner* opsional: *"Punya akun? Login agar riwayat pesanan tersimpan otomatis"* (dapat login Email/Password atau langsung *Guest Checkout*).
* Input wajib: **Nama Lengkap**, **Nomor WhatsApp** (dengan validasi/normalisasi format).
* Input opsional: **Email**, **Catatan Pesanan**.


* **Kode Voucher / Promo:**
* Input kode voucher + tombol **Terapkan** (serta tombol hapus voucher aktif).
* Umpan balik langsung: nominal potongan voucher, cakupan voucher (*Semua Item*, *Khusus Barang*, *Khusus Jasa*, atau *Item Tertentu*), atau pesan alasan tidak valid.


* **Pilihan Metode Pembayaran:**
* Selalu tampil: **Pembayaran Manual (Transfer Bank / QRIS / E-Wallet)**.
* Tampil bersyarat (hanya jika `duitku_enabled === true` & kredensial aktif): **Pembayaran Otomatis (Duitku)**.


* **Ringkasan Biaya & Tombol Checkout:**
* Rincian: *Subtotal*, *Diskon Item*, *Potongan Voucher*, dan *Total Bayar* yang jelas.
* Tombol utama **Buat Pesanan & Invoice** dengan *loading state* untuk mencegah klik ganda.



### 4.3 Halaman Tagihan / Invoice (`/invoice/[invoice_number]`)

* **Header Invoice & Status:**
* Nomor *invoice* unik (contoh: `INV-20261212-8492`), tanggal terbit, batas waktu pembayaran (*countdown*/informasi *auto-expire* bila masih `unpaid`), serta *badge* status pembayaran (`UNPAID`, `PAID`, `CANCELLED`/`EXPIRED`) dan status pengerjaan (`WAITING_PAYMENT`, `IN_PROGRESS`, `COMPLETED`).


* **Rincian Pembeli & Daftar Item:**
* Data pembeli, tabel/daftar item yang dibeli, kuantitas, harga satuan, diskon, potongan voucher, dan total akhir.


* **Instruksi Pembayaran, Konfirmasi WA & Unggah Bukti Bayar:**
* Jika metode **Manual**: daftar rekening bank / QRIS / e-wallet (dengan tombol **Salin** nomor rekening/nominal) + informasi tenggat waktu.
* Jika metode **Duitku** (saat aktif): tautan/instruksi pembayaran otomatis yang terhubung dengan status *webhook*.
* **Komponen Upload Bukti Pembayaran (User):**
* Tersedia untuk mengunggah file bukti bayar (`JPG`, `PNG`, `WEBP`, `PDF`, maks. 5 MB) dengan kompresi gambar otomatis di *client* sebelum upload.
* Menampilkan status bukti bayar (misalnya `Belum diunggah`, `Menunggu Verifikasi`, atau `Terverifikasi Lunas`) beserta *preview* gambar/tautan file yang sudah diunggah.


* **Tombol Konfirmasi Pembayaran via WhatsApp:**
* Menggunakan **Nomor WhatsApp Konfirmasi Pembayaran** dan **template pesan konfirmasi** yang diatur oleh admin di Dashboard Admin (dengan *placeholder* otomatis seperti `{{invoice_number}}`, `{{customer_name}}`, `{{items_summary}}`, `{{total_amount}}`, `{{proof_status}}`, serta *fallback* ke nomor WA utama toko jika nomor WA konfirmasi khusus dikosongkan).
* Membuka `[https://wa.me/](https://wa.me/)<wa_konfirmasi>?text=...` dengan teks yang sudah terisi rapi.


* **Tombol Cetak / Simpan PDF:**
* Menggunakan gaya CSS `@media print` yang menyembunyikan tombol navigasi/aksi agar hasil cetak/PDF bersih seperti dokumen tagihan resmi.





---

## 5. Spesifikasi UI/UX & Alur Tampilan Sisi Admin (`/admin`)

Dashboard Admin menggunakan tata letak **bersih, fungsional, berbasis tabel & panel form** (dengan *sidebar* di desktop dan *drawer/tabs* di mobile), serta proteksi akses yang hanya mengizinkan pengguna terautentikasi dengan `profiles.role = 'admin'`.

### 5.1 Ringkasan Metrik & Navigasi Tab/Menu

* **4 Kartu Metrik Utama (Ringkasan Cepat):**
* *Total Omzet Kotor (Paid)*, *Total Diskon/Voucher Terpakai*, *Pendapatan Bersih (Paid)*, dan *Pesanan Menunggu Verifikasi / Belum Lunas*.


* **Menu Navigasi Admin:**
1. `Pesanan & Bukti Bayar`
2. `Katalog (Barang & Jasa)`
3. `Voucher & Promo`
4. `Laporan Keuangan`
5. `Pengaturan Toko, WA & Pembayaran`



### 5.2 Tab 1: Manajemen Pesanan, Bukti Pembayaran & Verifikasi

* **Filter & Pencarian:**
* Filter *Invoice Status* (`Semua`, `unpaid`, `paid`, `cancelled`), filter *Fulfillment Status* (`Semua`, `waiting_payment`, `in_progress`, `completed`), filter bukti bayar (`Ada Bukti`, `Belum Ada Bukti`), serta kolom pencarian berdasarkan nomor *invoice*, nama pembeli, atau nomor WhatsApp.


* **Tabel & Detail Pesanan:**
* Menampilkan Nomor Invoice, Tanggal & Batas Waktu, Nama & WA Pembeli, Total Bayar, Metode (`Manual` / `Duitku`), Status Bukti Bayar, Status Invoice, dan Status Pengerjaan.
* **Modal / Panel Detail Pesanan:**
* Melihat rincian item, catatan pembeli, dan **pratinjau bukti pembayaran** yang diunggah pembeli.
* **Upload Bukti Pembayaran oleh Admin:** Form unggah bukti transfer langsung dari sisi admin (misalnya saat bukti dikirim via WhatsApp/chat pribadi) dengan pencatatan `payment_proof_uploaded_by = 'admin'`.
* **Tombol "Tandai Lunas (Paid)":** Mengubah status *invoice* menjadi `paid`, mengisi `paid_at` secara otomatis, menyesuaikan status pengerjaan bila perlu, dan mencatat *audit log*.
* *Dropdown* ubah status pengerjaan (`waiting_payment` → `in_progress` → `completed`) dan tombol batalkan pesanan (`cancelled`, dengan pengembalian stok otomatis jika item `goods`).





### 5.3 Tab 2: Manajemen Katalog (CRUD Barang & Jasa)

* Tombol **+ Tambah Item** dan daftar item dengan filter tipe (`goods` / `service`) serta status aktif/nonaktif.
* **Form Tambah/Edit Item:**
* Nama item, kategori, tipe (`goods` atau `service`).
* `base_price` (harga normal / harga coret) dan `sale_price` (harga jual aktif) dengan pratinjau otomatis persentase diskon.
* Pengaturan stok (wajib/aktif untuk `goods` yang memakai stok; opsional/tidak terbatas untuk `service`).
* Deskripsi, gambar (input URL atau unggah file ke Supabase Storage), dan *toggle* **Aktif / Nonaktif**.
* Tombol **Hapus** dengan konfirmasi aman.



### 5.4 Tab 3: Manajemen Voucher & Promo (Termasuk Cakupan Barang / Jasa Tertentu)

* Tombol **+ Buat Voucher** dan tabel daftar voucher (menampilkan kode, tipe diskon, nilai, **cakupan target**, minimal belanja, kuota terpakai, masa berlaku, dan status).
* **Form Voucher:**
* Kode voucher (otomatis kapital/bersih, misal `BARANG10` atau `JASA25`), tipe diskon (`percentage` atau `fixed`), nilai diskon.
* **Cakupan Target Voucher (`voucher_scope`):**
* `Semua Item` (`all`)
* `Khusus Barang saja` (`goods`)
* `Khusus Jasa saja` (`service`)
* `Item Tertentu saja` (`specific_items`) — menampilkan daftar *checkbox*/multi-select barang & jasa aktif agar voucher hanya berlaku untuk item yang dipilih.


* Minimal belanja (`min_order_amount`), kuota pemakaian (`usage_limit` & `used_count`), tanggal kedaluwarsa (`expires_at`), dan *toggle* **Aktif / Nonaktif**.



### 5.5 Tab 4: Laporan Keuangan Sederhana & Ekspor CSV

* **Filter Periode:** Pilih rentang tanggal (`start_date` – `end_date`) atau filter bulan.
* **Rekap Metrik (Khusus Transaksi `paid`):**
* **Total Omzet Kotor**, **Total Diskon/Voucher Terpakai**, **Pendapatan Bersih**, serta rincian pemisahan pendapatan **Barang (`goods`) vs. Jasa (`service`)**.


* **Tabel Rincian Transaksi Lunas & Tombol Export CSV:**
* Menampilkan daftar transaksi berstatus `paid` dalam periode terpilih dan tombol **Export Laporan ke CSV** yang mengunduh file `.csv` terstruktur untuk pembukuan.



### 5.6 Tab 5: Pengaturan Toko, WhatsApp Konfirmasi & Modul Pembayaran

* **Profil Toko & Pengaturan WhatsApp Konfirmasi Pembayaran:**
* Nama toko/freelancer dan **Nomor WhatsApp Utama Toko** (format internasional, misal `6281234567890`).
* **Nomor WhatsApp Khusus Konfirmasi Pembayaran** (`wa_confirmation_number`, opsional—jika diisi, tombol konfirmasi pembayaran di halaman *invoice* user mengarah ke nomor ini; jika kosong, otomatis memakai nomor WA utama toko).
* **Catatan / Template Pesan Konfirmasi Pembayaran** (`wa_confirmation_template`) yang diatur admin dan tampil/dipakai saat user klik tombol konfirmasi pembayaran via WhatsApp di halaman *invoice* (mendukung variabel seperti `{{invoice_number}}`, `{{customer_name}}`, `{{items_summary}}`, `{{total_amount}}`, `{{proof_status}}`), beserta pratinjau langsung hasil pesan dan panduan singkat yang tampil di halaman *invoice* user.
* Durasi kedaluwarsa *invoice* (jam, misalnya `24`).


* **Daftar Rekening / QRIS Tujuan Transfer:** Tambah, edit, hapus, dan urutkan metode pembayaran manual (nama bank/e-wallet/QRIS, nomor rekening/ID, atas nama, instruksi singkat).
* **Pengaturan Modul Pembayaran Otomatis (Duitku):**
* *Toggle* **Aktifkan Pembayaran Otomatis Duitku (`duitku_enabled`)** beserta indikator status kredensial *environment* (*Sandbox*/*Production* siap atau belum dikonfigurasi).



---

## 6. Model Data & Keamanan Basis Data (`supabase/schema.sql`)

Skema SQL di `supabase/schema.sql` disiapkan untuk langsung dijalankan di **SQL Editor Supabase**, mencakup:

* `profiles`: Menyimpan profil user dan `role` (`user` / `admin`) terhubung ke `auth.users`.
* `items`: Menyimpan katalog (`goods` / `service`), `base_price`, `sale_price`, `stock`, `is_active`, kategori, dan gambar.
* `vouchers`: Menyimpan kode promo, `discount_type` (`percentage` / `fixed`), `discount_value`, `voucher_scope` (`all`, `goods`, `service`, `specific_items`), `applicable_item_ids` (`uuid[]` / `jsonb`), `min_order_amount`, `usage_limit`, `used_count`, `expires_at`, dan `is_active`.
* `orders`: Menyimpan `invoice_number` unik, `access_token` unik untuk verifikasi *guest*, data pembeli, metode pembayaran (`manual` / `duitku`), kolom bukti bayar (`payment_proof_path`, `payment_proof_url`, `payment_proof_uploaded_at`, `payment_proof_uploaded_by`), nominal *subtotal*, *item_discount*, *voucher_discount*, *total_amount*, `invoice_status` (`unpaid`, `paid`, `cancelled`), `fulfillment_status` (`waiting_payment`, `in_progress`, `completed`), `expires_at`, dan `paid_at`.
* `order_items`: Menyimpan snapshot item pada setiap pesanan (`item_id`, `item_type`, `item_name`, `qty`, `unit_price`, `line_total`).
* `payment_logs`: Mencatat log *webhook/callback*, verifikasi manual, unggah bukti bayar, dan perubahan status (dengan kunci/penjagaan *idempotency*).
* `store_settings`: Menyimpan nama toko, nomor WA utama, nomor WA konfirmasi pembayaran (`wa_confirmation_number`), template/instruksi konfirmasi WA (`wa_confirmation_template`), metode transfer manual (`JSONB`), batas waktu *invoice*, dan *toggle* `duitku_enabled`.
* **Supabase Storage & RLS:** Kebijakan *Row Level Security* untuk melindungi data sensitif serta akses yang terkontrol untuk *bucket* bukti pembayaran dan aset katalog.

---

## 7. Standar Build & Dokumentasi Rilis (`README.md`)

* Seluruh kode ditulis dalam TypeScript (`strict` mode) agar lolos `next build` di Vercel tanpa *error*.
* Tidak ada *secret key* (`SUPABASE_SERVICE_ROLE_KEY`, *API key* Duitku) yang terekspos ke *client-side*.
* `README.md` memuat panduan praktis untuk:
1. Menjalankan `supabase/schema.sql` di SQL Editor Supabase (`Dev` dan `Prod`).
2. Menetapkan akun pribadi sebagai `admin` (`profiles.role = 'admin'`).
3. Mengatur *Environment Variables* di Vercel untuk *scope* `Preview` (`dev`) dan `Production` (`main`).
4. Alur *push* ke `dev` untuk uji coba/*Sandbox* dan *merge* ke `main` untuk rilis *Live* di `aturkata.my.id/katalog`.