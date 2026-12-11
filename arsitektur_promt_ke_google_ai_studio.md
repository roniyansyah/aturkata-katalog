Buatkan aplikasi web Fullstack menggunakan **Next.js (App Router)**, **TypeScript**, dan **Tailwind CSS** untuk kebutuhan **Katalog Barang & Jasa Freelancer Pribadi** yang siap dihubungkan ke **Supabase** dan di-deploy ke **Vercel**.

### 1. Stack & Arsitektur Teknis
- **Framework:** Next.js 14/15 (App Router), TypeScript, Tailwind CSS, Lucide Icons.
- **Database & Auth:** Supabase (`@supabase/supabase-js` dan `@supabase/ssr`).
- **Deployment Target:** Vercel (gunakan Environment Variables standar: `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`, serta fallback mock data jika env belum diisi agar aplikasi tetap bisa di-preview tanpa error).
- **Struktur Folder:** Pisahkan secara bersih antara `app/`, `components/`, `lib/supabase/`, `types/`, dan sediakan file `supabase/schema.sql` berisi struktur tabel SQL lengkap beserta Row Level Security (RLS) dasarnya.

### 2. Fitur Utama yang Harus Dibangun

#### A. Halaman Publik (Katalog & Checkout)
1. **Katalog Barang & Jasa:**
   - Filter kategori & tipe (`Semua`, `Barang`, `Jasa`).
   - Pencarian produk/jasa.
   - Tampilan harga normal, **harga coret (strikethrough)**, persentase diskon otomatis, dan badge stok/status tersedia.
   - Halaman/modal detail produk & jasa.
2. **Keranjang & Checkout (Guest + Login Opsional):**
   - Pembeli bisa langsung checkout **tanpa login** (cukup isi Nama, Nomor WhatsApp, Email opsional, Catatan pesanan) **ATAU** login menggunakan Supabase Auth (Email/Password) agar riwayat pesanannya tersimpan otomatis di profilnya.
   - Input **Kode Voucher / Promo** (validasi potongan nominal tetap atau persentase, masa berlaku, dan kuota pemakaian).
   - Rincian kalkulasi subtotal, diskon item, potongan voucher, dan total akhir.
3. **Halaman Tagihan / Invoice & Konfirmasi WA:**
   - Setelah checkout, generate **Nomor Invoice unik** (contoh: `INV-20261211-XXXX`) dengan status awal `unpaid`.
   - Tampilkan instruksi pembayaran manual (daftar rekening bank / QRIS / e-wallet yang dikelola dari pengaturan admin).
   - Tombol **"Konfirmasi Pembayaran via WhatsApp"** yang otomatis membuka link `https://wa.me/...` berisi template pesan terformat (Nomor Invoice, Nama Pembeli, Daftar Item, Total Bayar).
   - Fitur **Cetak / Simpan PDF Invoice** yang rapi (print-friendly CSS).

#### B. Dashboard Admin (Dilindungi Auth Admin)
1. **Manajemen Katalog (CRUD Barang & Jasa):**
   - Tambah/edit/hapus item, pilih tipe (`goods` atau `service`), atur `base_price` (harga coret), `sale_price` (harga jual aktif), stok (opsional untuk jasa), deskripsi, gambar URL, dan status aktif/nonaktif.
2. **Manajemen Voucher & Promo:**
   - Buat/edit kode voucher, tipe diskon (`percentage` atau `fixed`), nilai diskon, minimal belanja, kuota penggunaan, tanggal kedaluwarsa, dan toggle aktif/nonaktif.
3. **Manajemen Pesanan & Verifikasi Pembayaran Manual:**
   - Daftar semua order masuk dengan filter status invoice (`unpaid`, `paid`, `cancelled`) dan status pengerjaan/pengiriman (`waiting_payment`, `in_progress`, `completed`).
   - Tombol aksi **"Tandai Lunas (Paid)"** untuk memicu perubahan status invoice menjadi `paid` dan mencatat timestamp `paid_at` secara otomatis.
   - Pencarian cepat berdasarkan nomor invoice atau nama/WA pembeli.
4. **Laporan Keuangan Sederhana:**
   - Ringkasan metrik dari transaksi berstatus `paid`: Total Omzet Kotor, Total Diskon/Voucher Terpakai, Pendapatan Bersih, serta pemisahan pendapatan **Barang vs. Jasa**.
   - Filter laporan berdasarkan rentang tanggal / bulan.
   - Tombol **Export Laporan ke CSV**.
5. **Pengaturan Metode Pembayaran & Profil Toko:**
   - Form untuk mengatur nomor WhatsApp admin dan daftar rekening/QRIS tujuan transfer yang tampil di halaman invoice.

### 3. Desain UI/UX & Standar Kode
- Desain modern, bersih, responsif (mobile-first), dan profesional dengan palet warna netral yang nyaman dibaca.
- Pastikan tidak ada error TypeScript (`strict` safe) dan tidak ada secret key yang terekspos di client-side agar lolos proses `next build` di Vercel.
- Sertakan instruksi singkat di `README.md` untuk langkah setup Supabase SQL, pengisian `.env.local`, push ke GitHub, dan deploy ke Vercel.

Silakan generate struktur proyek lengkap beserta kode intinya secara bertahap dan terstruktur.







Beberapa Catatan Praktis Sebelum Kamu Eksekusi:

    Sinkronisasi GitHub & Vercel:

        Buat repositori baru di GitHub dengan cabang main (produksi) dan opsional dev (uji coba).

        Di Vercel, sambungkan repositori GitHub tersebut dan masukkan NEXT_PUBLIC_SUPABASE_URL serta NEXT_PUBLIC_SUPABASE_ANON_KEY di bagian Settings > Environment Variables sebelum deploy pertama kali.

    Manajemen Role Admin di Supabase:

        Saat menjalankan skema SQL di Supabase nanti, pastikan kamu menandai akun email pribadimu sebagai admin (misalnya lewat tabel profiles dengan kolom role = 'admin') agar hanya akunmu yang bisa membuka route /admin dan menekan tombol "Tandai Lunas (Paid)".