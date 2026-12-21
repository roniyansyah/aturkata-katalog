"use client";

import Link from "next/link";
import { PublicPageShell } from "@/components/legal/PublicPageShell";

const DEFAULT_SUPPORT_EMAIL = "admin@aturkata.my.id";

export function PrivacyPolicyContent() {
  return (
    <PublicPageShell
      eyebrow="Dokumen Legal · Perlindungan Data"
      title="Privacy Policy"
      subtitle="Kebijakan Privasi ini menjelaskan bagaimana Katalog Aturkata mengumpulkan, menggunakan, menyimpan, dan melindungi informasi pribadi Anda saat mengakses situs, masuk dengan Google/email, maupun melakukan transaksi."
      lastUpdated="20 Desember 2026"
    >
      {(settings) => {
        const storeName = settings?.store_name || "Katalog Aturkata";
        const supportEmail =
          settings?.support_email?.trim() || DEFAULT_SUPPORT_EMAIL;
        return (
          <article className="space-y-8 rounded-lg border border-[#e4e2dc] bg-white p-6 text-sm leading-relaxed text-[#3f3f46] sm:p-8">
            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                1. Pendahuluan & Pengendali Data
              </h2>
              <p>
                <strong>{storeName}</strong> (dioperasikan oleh Aturkata Studio
                pada domain{" "}
                <span className="font-mono text-xs">katalog.aturkata.my.id</span>{" "}
                dan{" "}
                <span className="font-mono text-xs">aturkata.my.id</span>)
                menghormati privasi setiap pengunjung dan pelanggan. Dengan
                menggunakan layanan kami, Anda menyetujui praktik pengelolaan
                data yang dijelaskan dalam dokumen ini.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                2. Informasi yang Kami Kumpulkan
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Data Akun Manual:</strong> nama lengkap, alamat email,
                  nomor WhatsApp, dan kata sandi (disimpan dalam bentuk hash
                  terenkripsi, bukan teks polos).
                </li>
                <li>
                  <strong>Data Masuk dengan Google (Google OAuth):</strong> jika
                  Anda memilih fitur <em>Lanjutkan dengan Google</em>, kami hanya
                  meminta akses profil dasar yang terdiri dari{" "}
                  <strong>nama tampilan, alamat email, dan foto profil</strong>{" "}
                  (bila tersedia). Kami <strong>tidak</strong> mengakses isi
                  Gmail, Google Drive, Kontak, Kalender, maupun data sensitif
                  akun Google lainnya.
                </li>
                <li>
                  <strong>Data Pesanan & Checkout:</strong> nama pemesan, nomor
                  WhatsApp, alamat email, daftar barang/jasa yang dibeli, kode
                  voucher, catatan pesanan, serta nomor invoice.
                </li>
                <li>
                  <strong>Data Bukti & Status Pembayaran:</strong> tangkapan
                  layar bukti transfer manual yang Anda unggah secara sukarela,
                  atau referensi status transaksi dari penyedia payment gateway
                  (seperti status lunas/batal/kedaluwarsa). Kami tidak menyimpan
                  nomor kartu kredit, kode CVV, maupun PIN perbankan Anda.
                </li>
                <li>
                  <strong>Data Teknis & Penyimpanan Lokal:</strong> cookie sesi
                  login untuk menjaga autentikasi serta penyimpanan lokal
                  browser (<code>localStorage</code>) khusus untuk menyimpan isi
                  keranjang belanja Anda.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                3. Tujuan Penggunaan Informasi
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Membuat, memverifikasi, dan mengelola akun pelanggan (baik
                  login manual maupun Google Sign-In).
                </li>
                <li>
                  Memproses pesanan, menerbitkan invoice, menghitung diskon atau
                  voucher, serta mengelola pengiriman barang/produk digital dan
                  pengerjaan jasa.
                </li>
                <li>
                  Melakukan verifikasi pembayaran manual maupun otomatis melalui
                  payment gateway.
                </li>
                <li>
                  Menyediakan dukungan pelanggan, pemrosesan permintaan reset
                  password, serta komunikasi terkait status pesanan melalui
                  WhatsApp atau email.
                </li>
                <li>
                  Mencegah penipuan, penyalahgunaan sistem, serta memenuhi
                  kewajiban pencatatan transaksi usaha yang berlaku.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                4. Berbagi Data dengan Pihak Ketiga
              </h2>
              <p>
                Kami tidak pernah menjual atau menyewakan data pribadi Anda
                kepada pihak mana pun. Data hanya dibagikan secara terbatas
                kepada penyedia infrastruktur yang diperlukan untuk menjalankan
                layanan:
              </p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Supabase:</strong> penyimpanan basis data, autentikasi
                  akun, dan penyimpanan berkas bukti pembayaran terproteksi.
                </li>
                <li>
                  <strong>Google LLC (Google OAuth):</strong> khusus apabila
                  Anda memilih masuk/daftar menggunakan akun Google. Penggunaan
                  informasi dari Google API mematuhi{" "}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#14532d] underline"
                  >
                    Google API Services User Data Policy
                  </a>
                  , termasuk persyaratan <em>Limited Use</em>.
                </li>
                <li>
                  <strong>Penyedia Payment Gateway (misalnya Duitku):</strong>{" "}
                  menerima rincian transaksi dasar (nomor invoice, nominal,
                  nama/email/kontak pembeli) guna memproses pembayaran secara
                  aman.
                </li>
                <li>
                  <strong>Otoritas Hukum:</strong> apabila diwajibkan oleh
                  peraturan perundang-undangan yang berlaku di Republik
                  Indonesia.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                5. Keamanan & Retensi Data
              </h2>
              <p>
                Kami menerapkan langkah pengamanan teknis yang wajar termasuk
                enkripsi koneksi HTTPS, cookie sesi dengan atribut keamanan{" "}
                <code>HttpOnly</code>, pembatasan akses berbasis peran (pengguna
                vs admin), serta verifikasi token untuk akses invoice.
              </p>
              <p>
                Data akun disimpan selama akun Anda aktif. Data transaksi dan
                invoice disimpan selama diperlukan untuk keperluan layanan
                pelanggan, garansi/dukungan produk, audit keuangan, dan
                kepatuhan hukum yang berlaku.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                6. Hak Pengguna & Permintaan Penghapusan Data
              </h2>
              <p>
                Anda berhak mengakses, memperbarui, atau meminta penghapusan
                data pribadi dan akun Anda kapan saja (termasuk mencabut akses
                Google Sign-In melalui pengaturan keamanan akun Google Anda).
              </p>
              <p>
                Untuk mengajukan permintaan penghapusan akun/data, silakan
                kirim email ke{" "}
                <a
                  href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                    `[${storeName}] Permintaan Penghapusan Data`
                  )}`}
                  className="font-mono text-xs font-medium text-[#14532d] underline"
                >
                  {supportEmail}
                </a>{" "}
                atau hubungi kami melalui halaman{" "}
                <Link
                  href="/contact"
                  className="font-medium text-[#14532d] underline"
                >
                  Contact
                </Link>{" "}
                dengan mencantumkan email akun yang terdaftar. Permintaan akan
                diproses maksimal 7 hari kerja (kecuali data pembukuan transaksi
                yang wajib disimpan menurut ketentuan hukum).
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                7. Cookie & Kontrol Browser
              </h2>
              <p>
                Kami hanya menggunakan cookie esensial untuk autentikasi sesi
                dan <code>localStorage</code> untuk isi keranjang belanja. Anda
                dapat menghapus atau menonaktifkan cookie melalui pengaturan
                browser, namun beberapa fitur seperti login dan riwayat pesanan
                mungkin tidak berfungsi optimal.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                8. Perubahan Kebijakan & Kontak Privasi
              </h2>
              <p>
                Kami dapat memperbarui Kebijakan Privasi ini sewaktu-waktu
                apabila ada perubahan fitur, integrasi layanan pembayaran, atau
                ketentuan hukum. Perubahan terbaru akan selalu ditampilkan pada
                halaman ini beserta tanggal pembaruannya.
              </p>
              <p>
                Pertanyaan mengenai Kebijakan Privasi ini dapat diajukan melalui{" "}
                <Link
                  href="/contact"
                  className="font-medium text-[#14532d] underline"
                >
                  halaman Contact
                </Link>{" "}
                atau lihat juga{" "}
                <Link
                  href="/terms-of-service"
                  className="font-medium text-[#14532d] underline"
                >
                  Terms of Service
                </Link>{" "}
                kami.
              </p>
            </section>
          </article>
        );
      }}
    </PublicPageShell>
  );
}
