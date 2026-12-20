"use client";

import Link from "next/link";
import { PublicPageShell } from "@/components/legal/PublicPageShell";

export function TermsOfServiceContent() {
  return (
    <PublicPageShell
      eyebrow="Dokumen Legal · Syarat & Ketentuan"
      title="Terms of Service"
      subtitle="Syarat dan Ketentuan ini mengatur penggunaan situs Katalog Aturkata, termasuk pembuatan akun, pembelian produk digital atau barang fisik, pemesanan jasa, pembayaran, pengiriman, serta kebijakan pengembalian dana."
      lastUpdated="20 Desember 2026"
    >
      {(settings) => {
        const storeName = settings?.store_name || "Katalog Aturkata";
        const expiryHours = settings?.invoice_expiry_hours ?? 24;
        return (
          <article className="space-y-8 rounded-lg border border-[#e4e2dc] bg-white p-6 text-sm leading-relaxed text-[#3f3f46] sm:p-8">
            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                1. Penerimaan Ketentuan
              </h2>
              <p>
                Dengan mengakses, menelusuri, mendaftar akun, atau melakukan
                transaksi di <strong>{storeName}</strong> (
                <span className="font-mono text-xs">katalog.aturkata.my.id</span>
                ), Anda menyatakan telah membaca, memahami, dan menyetujui
                untuk terikat oleh Syarat dan Ketentuan ini beserta{" "}
                <Link
                  href="/privacy-policy"
                  className="font-medium text-[#14532d] underline"
                >
                  Privacy Policy
                </Link>{" "}
                kami.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                2. Layanan & Identitas Katalog
              </h2>
              <p>
                {storeName} menyediakan katalog resmi milik Aturkata Studio yang
                mencakup:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Produk Digital:</strong> template desain, e-book,
                  panduan, dan aset digital siap unduh/akses.
                </li>
                <li>
                  <strong>Barang Fisik:</strong> perlengkapan cetak, stationery,
                  dan produk fisik studio lainnya.
                </li>
                <li>
                  <strong>Jasa Kreatif & Teknis:</strong> pengembangan web,
                  copywriting, audit UI/UX, dan layanan freelance lain sesuai
                  deskripsi di masing-masing halaman item.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                3. Akun Pengguna & Keamanan
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Anda dapat bertransaksi sebagai tamu (<em>guest checkout</em>{" "}
                  dengan nomor WhatsApp dan email aktif) maupun melalui akun
                  terdaftar (manual atau Google Sign-In).
                </li>
                <li>
                  Anda wajib memberikan informasi yang benar, akurat, dan
                  terbaru agar proses pengiriman, konfirmasi invoice, dan
                  dukungan pelanggan berjalan lancar.
                </li>
                <li>
                  Anda bertanggung jawab menjaga kerahasiaan akses akun Anda.
                  Apabila lupa kata sandi, Anda dapat mengajukan reset password
                  melalui menu Profil atau menghubungi admin melalui halaman{" "}
                  <Link
                    href="/contact"
                    className="font-medium text-[#14532d] underline"
                  >
                    Contact
                  </Link>
                  .
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                4. Harga, Diskon, Voucher & Ketersediaan
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Seluruh harga ditampilkan dalam mata uang Rupiah (IDR) dan
                  dapat berubah sewaktu-waktu tanpa pemberitahuan sebelumnya.
                  Harga yang berlaku bagi suatu pesanan adalah harga yang
                  tercantum pada invoice saat checkout berhasil dibuat.
                </li>
                <li>
                  Kode voucher hanya berlaku sesuai syarat cakupan (semua item,
                  khusus barang, khusus jasa, atau item tertentu), minimum
                  belanja, kuota pemakaian, dan masa aktif.
                </li>
                <li>
                  Ketersediaan stok barang dicatat secara berkala; apabila
                  terjadi ketidaksesuaian stok setelah pembayaran diterima, kami
                  akan menghubungi Anda untuk pilihan penyesuaian jadwal atau
                  pengembalian dana penuh.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                5. Pembayaran & Batas Waktu Invoice
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Pembayaran dapat dilakukan melalui metode yang tersedia di
                  halaman checkout, yaitu <strong>transfer manual</strong>{" "}
                  (dengan unggah bukti pembayaran dan verifikasi admin) atau{" "}
                  <strong>payment gateway otomatis</strong> (bila diaktifkan).
                </li>
                <li>
                  Setiap invoice memiliki batas waktu pembayaran selama{" "}
                  <strong>{expiryHours} jam</strong> (atau sesuai yang tertera
                  pada halaman invoice Anda). Apabila melewati batas waktu tanpa
                  pembayaran, invoice akan otomatis kedaluwarsa (
                  <code>expired</code>) dan stok akan dikembalikan.
                </li>
                <li>
                  Pesanan baru diproses setelah status invoice terverifikasi
                  lunas (<code>paid</code>).
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                6. Pengiriman & Pengerjaan Pesanan
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Produk Digital:</strong> tautan akses atau file
                  dikirimkan ke email/WhatsApp yang terdaftar setelah pembayaran
                  terverifikasi lunas.
                </li>
                <li>
                  <strong>Barang Fisik:</strong> diproses dan dikirim sesuai
                  kesepakatan alamat/kurir yang dikonfirmasi melalui WhatsApp
                  setelah pembayaran lunas.
                </li>
                <li>
                  <strong>Jasa Kreatif/Teknis:</strong> dimulai setelah
                  pembayaran lunas dan brief diterima. Estimasi hari kerja dan
                  jumlah revisi mengikuti deskripsi pada masing-masing layanan.
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                7. Kebijakan Pembatalan & Pengembalian Dana (Refund)
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Pesanan Belum Dibayar (Unpaid):</strong> dapat
                  dibatalkan kapan saja sebelum pembayaran dilakukan melalui
                  konfirmasi ke admin.
                </li>
                <li>
                  <strong>Produk Digital:</strong> karena sifatnya yang dapat
                  langsung diakses/diunduh, pembayaran yang telah lunas dan
                  tautan file yang sudah dikirimkan bersifat{" "}
                  <strong>tidak dapat dikembalikan (non-refundable)</strong>,
                  kecuali file terbukti rusak/tidak sesuai deskripsi dan kami
                  gagal memperbaikinya.
                </li>
                <li>
                  <strong>Barang Fisik:</strong> pengembalian atau penggantian
                  dapat diajukan maksimal 3×24 jam setelah barang diterima bila
                  terdapat cacat produksi atau salah kirim, disertai bukti foto
                  dan video unboxing.
                </li>
                <li>
                  <strong>Jasa Kreatif/Teknis:</strong> pembatalan dengan
                  pengembalian dana penuh hanya berlaku apabila pengerjaan belum
                  dimulai. Jika pengerjaan sudah berjalan, pengembalian dana
                  dihitung proporsional berdasarkan progres pekerjaan yang
                  telah diselesaikan.
                </li>
                <li>
                  Pengajuan refund yang disetujui diproses ke rekening/kanal
                  pembayaran asal dalam waktu maksimal 5–7 hari kerja (dikurangi
                  biaya administrasi bank/payment gateway bila berlaku).
                </li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                8. Hak Kekayaan Intelektual
              </h2>
              <p>
                Seluruh konten, desain, teks, foto, dan produk digital pada{" "}
                {storeName} dilindungi hak cipta. Pembelian produk digital
                memberikan lisensi penggunaan sesuai deskripsi produk dan tidak
                memberikan izin untuk menjual kembali, mendistribusikan ulang,
                atau mengklaim karya tersebut sebagai milik pihak lain tanpa
                persetujuan tertulis dari Aturkata Studio.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                9. Penggunaan yang Dilarang & Batasan Tanggung Jawab
              </h2>
              <p>
                Pengguna dilarang mengunggah bukti pembayaran palsu, mencoba
                mengakses data pengguna lain tanpa izin, menyalahgunakan kode
                voucher, atau melakukan tindakan yang mengganggu ketersediaan
                sistem. Kami berhak membatalkan pesanan atau menangguhkan akun
                yang terbukti melanggar ketentuan ini.
              </p>
              <p>
                Kami berupaya menjaga akurasi informasi dan kelancaran sistem,
                namun tidak bertanggung jawab atas gangguan sementara akibat
                pemeliharaan, jaringan pihak ketiga, atau kejadian di luar
                kendali wajar (<em>force majeure</em>).
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#18181b]">
                10. Hukum yang Berlaku & Penyelesaian Sengketa
              </h2>
              <p>
                Syarat dan Ketentuan ini diatur dan ditafsirkan berdasarkan
                hukum yang berlaku di Republik Indonesia. Apabila terjadi
                perbedaan pendapat atau kendala transaksi, kami mengutamakan
                penyelesaian secara musyawarah melalui saluran dukungan resmi di
                halaman{" "}
                <Link
                  href="/contact"
                  className="font-medium text-[#14532d] underline"
                >
                  Contact
                </Link>
                .
              </p>
            </section>
          </article>
        );
      }}
    </PublicPageShell>
  );
}
