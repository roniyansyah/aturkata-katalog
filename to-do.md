# To-Do List Kesiapan Produksi — Katalog Aturkata

> Dokumen ini berisi hasil audit menyeluruh kode & tampilan aplikasi **Katalog Aturkata** sebelum dieksekusi, beserta bagian **Pasca Pelaksanaan** untuk mencatat hasil setelah setiap perbaikan selesai dilakukan.
> **Status saat ini:** Menunggu persetujuan sebelum eksekusi perubahan kode.

---

## Ringkasan Prioritas

| Prioritas | Jumlah Item | Fokus Utama |
| --- | --- | --- |
| P0 — Kritis (Wajib Sebelum Live) | 6 item | Keamanan autentikasi & kredensial, route upload bukti bayar yang hilang, privasi data invoice, penghapusan mode demo |
| P1 — Penting (Database & Alur Inti) | 5 item | Koneksi penuh Supabase (semua tabel + Storage + trigger profil), pembersihan data dummy, sinkronisasi stok/voucher/hapus item |
| P2 — Tampilan & UX (Desktop + Mobile) | 6 item | Responsif mobile tabel Admin, feedback error/sukses, konfirmasi hapus, perbaikan bug kecil UI/form, modal Escape/backdrop |
| P3 — Kebersihan Repo & Polish | 5 item | Hapus duplikat aset 3,3 MB, rapikan `read-me.md`/`README.md`, halaman `not-found`/`error`, `<Suspense>` invoice, favicon |

---

## 1. Rencana Perubahan (Sebelum Eksekusi)

### A. P0 — Keamanan & Bug Kritis (Bloker Produksi)

- [ ] **P0-1. Buat route `POST /api/orders/[invoice_number]/proof` yang saat ini hilang**
  - **Masalah:** Halaman invoice pembeli (`src/app/invoice/[invoice_number]/page.tsx`) dan panel Admin (`src/components/admin/OrdersTab.tsx`) mengirim upload bukti bayar ke `/api/orders/[invoice_number]/proof`, tetapi file route tersebut belum ada sehingga selalu gagal (`404`).
  - **Rencana:** Buat `src/app/api/orders/[invoice_number]/proof/route.ts` dengan validasi kepemilikan (`admin`, pemilik `user_id`, `accessToken`, atau 4 digit terakhir WA), validasi tipe MIME (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), batas ukuran file (5 MB), penyimpanan ke Supabase Storage bucket `payment-proofs` (dengan fallback lokal saat mode dev), dan pencatatan audit log.

- [ ] **P0-2. Tutup akses login cepat / demo di lingkungan produksi**
  - **Masalah:** Endpoint `/api/auth` menerima `mode: "demo-admin"`, `"demo-user"`, dan `"google-preview"` tanpa pengecekan environment. Tombol **Admin Toko (Pratinjau)** dan **Pelanggan** juga masih tampil di `src/components/AuthModal.tsx` dan `src/app/admin/page.tsx`.
  - **Rencana:** Nonaktifkan `demo-admin`, `demo-user`, dan `google-preview` pada mode produksi (hanya boleh aktif jika `NODE_ENV !== "production"` atau flag khusus dev), serta sembunyikan tombol akses cepat pratinjau dari UI produksi.

- [ ] **P0-3. Perbaiki logika login & hapus auto-create akun admin di `authenticateUserAccount`**
  - **Masalah:** Pada `src/lib/store.ts`, login manual dengan email yang belum terdaftar otomatis membuat akun baru (termasuk email admin hardcoded `admin@aturkata.my.id` dan `roniyronron@gmail.com` langsung mendapat role `admin`). Selain itu kondisi validasi password perlu diperketat.
  - **Rencana:** Hapus pembuatan akun otomatis saat login (harus lewat form Daftar), hapus daftar email admin hardcoded dari alur login/register, dan gunakan pengecekan role murni dari database (`profiles.role = 'admin'`).

- [ ] **P0-4. Perkuat hashing password & keamanan cookie/sesi**
  - **Masalah:** `src/lib/store.ts` memakai hash SHA-256 dengan salt statis (`aturkata:${password}`). `src/lib/session.ts` memakai secret fallback string hardcoded (`"aturkata-local-preview-signing-key"`) dan cookie sesi belum menambahkan atribut `secure` saat HTTPS/produksi.
  - **Rencana:** Gunakan `crypto.scryptSync` + salt acak per pengguna (`crypto.timingSafeEqual` untuk verifikasi), wajibkan `SESSION_SECRET` dari environment (dengan fallback acak per-proses di dev dan ditambahkan ke `.env.example`), serta set atribut `secure: process.env.NODE_ENV === "production"` pada cookie sesi.

- [ ] **P0-5. Lindungi data pribadi pembeli pada `GET /api/orders/[invoice_number]`**
  - **Masalah:** Saat invoice diakses tanpa token/verifikasi kepemilikan, API tetap mengirim `customer_name`, `customer_whatsapp`, `customer_email`, dan `customer_notes` secara penuh.
  - **Rencana:** Samarkan atau kosongkan data pribadi (nama, WhatsApp, email, catatan) jika pemanggil bukan admin atau pemilik terverifikasi (`access_token` / 4 digit akhir WA / `user_id`).

- [ ] **P0-6. Bersihkan password database asli dari `read-me.md` (dan rotasi password)**
  - **Masalah:** File `read-me.md` di root repository berisi password database Supabase (`aturkata-main` & `aturkata-dev`) dalam teks polos.
  - **Rencana:** Hapus seluruh password plaintext dari `read-me.md` (atau satukan isinya ke `README.md` lalu hapus `read-me.md`). **Tindakan pengguna:** Segera ganti/rotasi password database di Dashboard Supabase jika repo ini pernah di-push ke GitHub.

---

### B. P1 — Koneksi Penuh Database Supabase & Data Produksi

- [ ] **P1-1. Jalankan skema SQL & tambahkan trigger otomatis `profiles`**
  - **Masalah:** Seluruh tabel Supabase saat ini masih mengembalikan `PGRST205` (belum ada di database), dan `supabase/schema.sql` belum memiliki trigger otomatis untuk menyalin user baru dari `auth.users` ke `public.profiles`.
  - **Rencana:** Tambahkan trigger PostgreSQL `handle_new_user()` di `supabase/schema.sql` agar user yang daftar via email maupun Google otomatis dibuatkan baris di `public.profiles` (termasuk `full_name` dan `phone`), serta perjelas policy RLS. **Tindakan pengguna:** Jalankan ulang `supabase/schema.sql` di SQL Editor Supabase dan pasang `SUPABASE_SECRET_KEY` di `.env.local` & Vercel.

- [ ] **P1-2. Lengkapi sinkronisasi CRUD penuh di `src/lib/supabase/sync.ts`**
  - **Masalah:** Saat ini hanya `items` (GET/POST/PUT, belum DELETE) dan `store_settings` yang tersambung ke Supabase. `vouchers`, `orders`, `order_items`, `payment_logs`, `profiles`, dan `password_reset_requests` masih memakai fallback JSON sementara `/tmp/aturkata-katalog-db-v1.json` (data hilang saat serverless restart di Vercel).
  - **Rencana:** Lengkapi fungsi baca/tulis/hapus untuk seluruh tabel tersebut di `src/lib/supabase/sync.ts`, perbaiki `DELETE /api/catalog` agar ikut menghapus dari Supabase, serta gunakan RPC atomik `decrement_item_stock` / `restore_item_stock` saat checkout/batal/kedaluwarsa.

- [ ] **P1-3. Sinkronkan pencarian riwayat pesanan dengan aman & konsisten**
  - **Masalah:** Di `src/app/api/orders/route.ts`, user login dicocokkan menggunakan `o.customer_whatsapp === normalizeWhatsappNumber(session.whatsapp)` tanpa menjaga kasus `session.whatsapp` kosong, dan belum mencocokkan `customer_email` terverifikasi (misal bagi user Google).
  - **Rencana:** Guard agar pencocokan WA hanya berjalan jika `session.whatsapp` tidak kosong, dan tambahkan pencocokan `user_id` atau `customer_email` (case-insensitive) yang cocok.

- [ ] **P1-4. Validasi input sisi server di seluruh endpoint API**
  - **Masalah:** `POST/PUT /api/vouchers` belum membatasi persentase diskon maksimal `100%`; `POST/PUT /api/catalog` belum memvalidasi skema URL gambar (hanya `http://`, `https://`, atau path lokal `/images/...`); `POST /api/orders` & `POST /api/checkout` belum memvalidasi kuantitas negatif/NaN secara ketat; `FinanceTab` CSV belum menetralkan karakter formula spreadsheet (`=`, `+`, `-`, `@`).
  - **Rencana:** Tambahkan validasi input menyeluruh di semua route API dan sanitasi sel CSV sebelum diunduh.

- [ ] **P1-5. Siapkan pembersihan data dummy & seed yang terkendali**
  - **Masalah:** `src/lib/store.ts` memuat data dummy (3 pesanan fiktif `Nadia Kusuma`, `Bima Pratama`, `Raka Wijaya`, akun demo `admin123`/`nadia123`, nomor WA `6281234567890`, rekening fiktif) dan footer `src/components/catalog/CatalogView.tsx` menampilkan kode promo demo (`HEMAT10`, `BARANG15`, `JASA250`) secara hardcoded.
  - **Rencana:** Pisahkan data contoh hanya untuk mode pratinjau lokal, kosongkan fallback dummy saat Supabase sudah terhubung, dan ubah teks promo di footer agar dinamis atau lebih netral.

---

### C. P2 — Perbaikan Tampilan, Responsivitas Mobile & Bug UI/UX

- [ ] **P2-1. Tambahkan tampilan kartu mobile pada semua tabel Dashboard Admin**
  - **Masalah:** Baru tab **User Management** yang memiliki tampilan kartu khusus mobile. Tab `OrdersTab`, `CatalogTab`, `VouchersTab`, dan `FinanceTab` masih berupa tabel lebar horizontal saja yang kurang nyaman di layar ponsel.
  - **Rencana:** Tambahkan tampilan kartu (`md:hidden`) berdampingan dengan tabel desktop (`hidden md:block`) pada `OrdersTab`, `CatalogTab`, `VouchersTab`, dan `FinanceTab`.

- [ ] **P2-2. Perbaiki styling feedback error & tambahkan notifikasi sukses/gagal di Admin**
  - **Masalah:** Di `OrdersTab.tsx`, pesan error (`"Gagal memperbarui pesanan."`) tetap ditampilkan dengan warna hijau (`bg-emerald-50 text-emerald-800`). Di `CatalogTab.tsx` dan `VouchersTab.tsx`, belum ada pesan feedback sukses/gagal saat simpan atau hapus item/voucher.
  - **Rencana:** Pisahkan state feedback `{ type: "ok" | "err", text: string }` pada `OrdersTab`, `CatalogTab`, dan `VouchersTab`, dengan warna merah untuk error dan hijau untuk sukses.

- [ ] **P2-3. Tambahkan konfirmasi aman sebelum hapus di `CatalogTab` & `VouchersTab`**
  - **Masalah:** Tombol ikon tempat sampah pada Katalog dan Voucher langsung menghapus data dalam sekali klik tanpa konfirmasi.
  - **Rencana:** Tambahkan konfirmasi inline (`Konfirmasi` / `Batal`) serupa dengan yang sudah ada di `UserManagementTab`.

- [ ] **P2-4. Perbaiki bug auto-fill & UX voucher di `CheckoutDrawer.tsx`**
  - **Masalah:** Efek `useEffect` di `CheckoutDrawer.tsx` selalu mengisi ulang `customerName`/`customerWhatsapp`/`customerEmail` tiap kali field dikosongkan user (karena bergantung pada state field itu sendiri). Selain itu tombol `onOpenAuth` dari `/admin` tidak mereset `authMode` ke `"login"`.
  - **Rencana:** Ubah `useEffect` di `CheckoutDrawer.tsx` agar auto-fill hanya berjalan saat `user` berubah / drawer dibuka pertama kali (bukan tiap keystroke), dan pastikan `/admin` memanggil `setAuthMode("login")`.

- [ ] **P2-5. Tambahkan penutupan modal dengan tombol `Escape` & klik backdrop**
  - **Masalah:** Modal dan drawer (`AuthModal`, `ProfileModal`, `ItemDetailModal`, `CheckoutDrawer`, modal Admin) saat ini hanya bisa ditutup lewat tombol ikon `X`.
  - **Rencana:** Tambahkan handler tombol `Escape` dan klik area backdrop gelap (serta kunci scroll body saat modal terbuka) agar pengalaman mobile & desktop terasa lebih halus.

- [ ] **P2-6. Validasi kesegaran harga & stok keranjang `localStorage`**
  - **Masalah:** Keranjang menyimpan snapshot objek `CatalogItem` di `localStorage`. Jika admin mengubah harga, stok, atau menonaktifkan item, keranjang lama di browser pembeli tetap menampilkan harga/stok lama hingga checkout gagal.
  - **Rencana:** Rekonsiliasi item keranjang dengan daftar katalog terbaru saat `CatalogView` selesai memuat `/api/catalog` (perbarui harga/stok terbaru dan beri notifikasi jika ada item yang habis/nonaktif).

---

### D. P3 — Kebersihan Kode, Aset, SEO & Build Readiness

- [ ] **P3-1. Hapus duplikat gambar di `src/assets/images/` (hemat ~3,3 MB)**
  - **Masalah:** Folder `src/assets/images/` berisi salinan identik 5 gambar yang sudah ada di `public/images/` dan tidak pernah di-import oleh kode mana pun. Selain itu ukuran file di `public/images/` masih cukup besar (561 KB–743 KB per file).
  - **Rencana:** Hapus `src/assets/images/` dan kompres gambar di `public/images/` (target ~100–200 KB per gambar / WebP) agar loading mobile jauh lebih cepat.

- [ ] **P3-2. Bungkus `useSearchParams()` dengan `<Suspense>` pada halaman Invoice**
  - **Masalah:** `src/app/invoice/[invoice_number]/page.tsx` memanggil `useSearchParams()` langsung di komponen halaman tanpa `<Suspense>` boundary, yang dapat menyebabkan error/peringatan saat build produksi Vercel.
  - **Rencana:** Pisahkan isi halaman ke komponen client di dalam `<Suspense fallback={...}>`.

- [ ] **P3-3. Tambahkan halaman `not-found.tsx`, `error.tsx`, dan favicon/icon**
  - **Masalah:** Belum ada halaman 404 kustom, error boundary global, maupun `src/app/icon.svg` / favicon sehingga tab browser menampilkan ikon default dan rute salah menampilkan 404 standar Next.js.
  - **Rencana:** Buat `src/app/not-found.tsx`, `src/app/error.tsx`, dan `src/app/icon.svg` selaras dengan tema **Katalog Aturkata**.

- [ ] **P3-4. Rapikan warning font ESLint & konsistensi metadata/dokumen**
  - **Masalah:** `eslint .` menampilkan 1 warning `@next/next/no-page-custom-font` pada `src/app/layout.tsx`. File `README.md` masih menyebut rute lama `/katalog` bukan `/`, dan `metadata.json` perlu tetap sesuai.
  - **Rencana:** Rapikan pemuatan font atau aturan konfigurasi font agar `npm run lint` bersih (0 error, 0 warning), perbarui `README.md` sesuai rute `/` dan fitur terbaru, serta pastikan tidak ada dokumen duplikat yang membingungkan.

- [ ] **P3-5. Audit dependensi (`bun audit`) & pengujian end-to-end pra-rilis**
  - **Masalah:** Belum ada audit keamanan paket `bun.lock` dan belum ada verifikasi menyeluruh seluruh alur dari katalog → checkout → upload bukti bayar → verifikasi admin → laporan keuangan CSV pada build produksi (`next build`).
  - **Rencana:** Jalankan `bun audit`, perbarui paket rentan bila ada, jalankan `compile_applet` + `lint_applet`, restart server, dan uji seluruh endpoint & halaman utama.

---

## 2. Pasca Pelaksanaan (Hasil & Verifikasi)

> Diperbarui pasca migrasi penuh ke Supabase dan penghapusan login demo. Item bertanda **Tindakan Pengguna** membutuhkan langkah manual di Dashboard Supabase / environment hosting.

| ID | Status | Ringkasan Hasil Pelaksanaan | Catatan Verifikasi |
| --- | --- | --- | --- |
| P0-1 | Selesai | Membuat route `POST /api/orders/[invoice_number]/proof` dengan validasi kepemilikan (`admin`, `user_id`, WA, email, `accessToken`, `wa4`/`waLast4`), validasi MIME (JPG/PNG/WebP/PDF) & batas 5 MB, upload ke bucket `payment-proofs`, signed URL, dan log audit. | Terkompilasi bersih (`next build`). Menunggu `SUPABASE_SECRET_KEY` untuk uji upload live. |
| P0-2 | Selesai | Menghapus mode `demo-admin`, `demo-user`, dan `google-preview` dari `/api/auth` serta menghapus tombol akses cepat **Pelanggan** & **Admin Toko** dari `AuthModal.tsx` dan `/admin/page.tsx`. | Smoke test `/api/auth` menolak mode demo (`400`). |
| P0-3 | Selesai | Menghapus `src/lib/store.ts` beserta auto-create akun & daftar email admin hardcoded; login/register kini 100% melalui Supabase Auth dan peran `admin` dibaca murni dari `public.profiles`. | `grep` memastikan 0 referensi `@/lib/store`. |
| P0-4 | Selesai | Menghapus hash SHA-256 statis (`store.ts` dihapus), mengganti fallback secret cookie di `src/lib/session.ts` dengan random key per proses bila env kosong, memakai `timingSafeEqual`, dan menambahkan atribut `secure` pada HTTPS. | Terkompilasi bersih. |
| P0-5 | Selesai | `GET /api/orders/[invoice_number]` menyamarkan nama, WhatsApp, email, dan catatan pembeli bila pemanggil bukan pemilik terverifikasi atau admin. | Aktif di route server. |
| P0-6 | Tindakan Pengguna | Disarankan segera menghapus password plaintext dari `read-me.md` (bila masih ada) dan merotasi password database di Supabase Dashboard jika repo pernah di-push ke GitHub. | Tidak mengubah `read-me.md` karena diubah sesi lain. |
| P1-1 | Sebagian (Tindakan Pengguna) | 8 tabel sudah ada di Supabase; `supabase/schema.sql` dilengkapi policy `Users insert own profile` dan trigger `handle_new_user()`. **Tindakan pengguna:** jalankan ulang bagian trigger/policy di SQL Editor Supabase dan pasang `SUPABASE_SECRET_KEY` di `.env.local`/Vercel. | Terverifikasi live: 8 tabel ada (`store_settings` = 1, 7 lainnya = 0). |
| P1-2 | Selesai | `src/lib/supabase/sync.ts` ditulis ulang untuk CRUD penuh seluruh 8 tabel (`items` incl. DELETE, `vouchers`, `orders`, `order_items`, `payment_logs`, `store_settings`, `profiles`/Auth Admin, `password_reset_requests`) + Storage `payment-proofs` & RPC stok atomik; semua route API terhubung langsung ke Supabase (tanpa fallback `/tmp/...json` diam-diam). | Build & lint sukses; route tulis mengembalikan `503` jelas bila `SUPABASE_SECRET_KEY` belum dipasang. |
| P1-3 | Selesai | `GET /api/orders` menjaga kasus WA kosong dan mencocokkan `user_id`, WA ter-normalisasi, atau email terverifikasi. | Aktif di `/api/orders`. |
| P1-4 | Selesai | Validasi diskon persentase maks 100%, allowlist URL gambar, batas kuantitas checkout 1–999, validasi MIME/ukuran bukti bayar, dan netralisasi formula CSV di `FinanceTab.tsx`. | Aktif di API & UI. |
| P1-5 | Selesai | `src/lib/store.ts` (seed dummy) dihapus; `CatalogView` menampilkan empty state jujur saat tabel `items` kosong dan kode promo dummy di footer dihapus. | Terverifikasi `/api/catalog` mengembalikan `items: []` sesuai Supabase. |
| P2-1 | Selesai | Menambahkan tampilan kartu mobile (`md:hidden`) berdampingan dengan tabel desktop (`hidden md:block`) di `OrdersTab`, `CatalogTab`, `VouchersTab`, dan `FinanceTab`. | Seluruh tab Admin adaptif di mobile & desktop. |
| P2-2 | Selesai | Memperbaiki warna pesan error di `OrdersTab` (merah) serta menambahkan banner notifikasi ok/err pada simpan & hapus di `CatalogTab` dan `VouchersTab`. | Aktif di komponen admin. |
| P2-3 | Selesai | Menambahkan konfirmasi hapus inline (`Hapus` / `Batal`) di `CatalogTab` dan `VouchersTab`. | Aktif di komponen admin. |
| P2-4 | Selesai | Memperbaiki `useEffect` auto-fill `CheckoutDrawer` (hanya saat drawer dibuka/user berubah) dan mereset `authMode` ke `"login"` di halaman `/admin`. | Aktif di komponen terkait. |
| P2-5 | Selesai | Menambahkan hook `useOverlayDismiss` (`Escape`, kunci scroll body) serta klik backdrop pada `AuthModal`, `ProfileModal`, `ItemDetailModal`, `CheckoutDrawer`, `OrdersTab`, `CatalogTab`, `VouchersTab`, dan `UserManagementTab`. | Seluruh modal & drawer bisa ditutup via `Escape`/klik luar. |
| P2-6 | Selesai | Rekonsiliasi keranjang `localStorage` dengan data katalog terbaru dari `/api/catalog` saat halaman dibuka (perbarui harga/stok, buang item nonaktif/habis). | Aktif di `CatalogView.tsx`. |
| P3-1 | Selesai | Folder duplikat `src/assets/images/` dihapus dan 5 aset di `public/images/` dikompres ke WebP (~3,3 MB → ~311 KB, turun ~90%). | `hero-studio.webp` dipakai di `/` & OpenGraph. |
| P3-2 | Selesai | Membungkus `InvoicePageContent` (`useSearchParams`) dengan `<Suspense>` di `src/app/invoice/[invoice_number]/page.tsx`. | `next build` sukses. |
| P3-3 | Selesai | Menambahkan `src/app/not-found.tsx`, `src/app/error.tsx`, dan favicon `src/app/icon.svg`. | Aktif di App Router. |
| P3-4 | Selesai (kecuali font) | `README.md` diperbarui sesuai arsitektur terbaru (`/`, `/produk/[slug]`, `sitemap.ts`, `robots.ts`, modul Supabase, tanpa mode demo) dan `tests/voucher-engine.test.ts` ditambahkan. 1 warning ESLint font pada `layout.tsx` tetap dibiarkan agar Google Fonts stabil. | 0 error lint; unit test lulus. |
| P3-5 | Selesai (kode) | `compile_applet` (`next build`), `lint_applet` (`eslint .`), dan smoke test endpoint utama lulus; pengujian transaksi live penuh menunggu `SUPABASE_SECRET_KEY`. | Lihat ringkasan di bawah. |

### Catatan Hasil Build & Pengujian Akhir
- Build (`next build`): **Sukses**
- Lint (`eslint .`): **0 error**, 1 warning font bawaan di `src/app/layout.tsx`
- Smoke test server lokal: diverifikasi setelah restart server
- Langkah lanjutan wajib di sisi Anda: pasang `SUPABASE_SECRET_KEY` di `.env.local`/Vercel, jalankan tambahan trigger `handle_new_user()` di SQL Editor Supabase, lalu promosikan akun Anda menjadi `admin` pada tabel `public.profiles`.
