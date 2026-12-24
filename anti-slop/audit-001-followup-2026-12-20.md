# SatuUsaha · Hasil perbaikan UI dan UX

20 Desember 2026 · Laravel ERP · Antislop AFTER · [Audit 001](audit-001-2026-12-20.md)

Seluruh 22 temuan sudah ditangani di kode. Uji berikut membedakan hasil pada data demo, respons simulasi dan pemeriksaan kode. Tidak ada perubahan skema MySQL.

## Pemeriksaan ulang per temuan

| No. | Perubahan | Hasil dan dasar pemeriksaan |
|---|---|---|
| 01 | Laporan SDM memakai bulan dan divisi aktif. Total karyawan diberi cakupan seluruh perusahaan saat ini. | Chrome menampilkan Januari 2026 saat bulan diganti. Februari 2030 dengan filter divisi menghasilkan nol batang persentase dan pesan data kosong. |
| 02 | Aktivitas Kantor mengambil agenda dan kabar dari API. Jadwal pribadi dibuka melalui Ruang Saya. | Respons kosong tidak memunculkan town hall. Model shift hanya menyimpan tanggal dan waktu, sehingga aplikasi tidak menebak WFO/WFA berdasarkan hari. |
| 03 | Riwayat, saldo dan jenis cuti dimuat terpisah. Status gagal dan Coba Lagi ditambahkan pada sumber data HR dan absensi. | Simulasi 503 jenis cuti tetap menampilkan dua status riwayat dan menghalangi pengajuan. Sesudah pemulihan API dan Coba Lagi, pengajuan tersedia kembali. |
| 04 | Pencarian tim di server, agregat kehadiran sebelum paginasi dan navigasi halaman. Hadir mencakup terlambat. Riwayat pribadi memisahkan tepat waktu dan terlambat. | Chrome mencapai karyawan ke-51 dan pengajuan ke-31 pada data simulasi. Tes MySQL memeriksa 31 hari, baris halaman ketiga, hasil kosong dan larangan akses. |
| 05 | Ekspor CSV UTF-8 mengikuti filter. Daftar kehadiran dan cuti mencakup semua halaman. Laporan berisi ringkasan. | Tiga unduhan berisi BOM dan header yang sesuai. Sampel berisi 40 baris kehadiran, 2 pengajuan dan 11 baris ringkasan. Periode kosong memberi pesan tanpa file kosong. |
| 06 | Target tombol minimal 44 px, status lokasi terpisah, konfirmasi sebelum nonaktif. | Ukuran tombol utama diperiksa pada halaman awal tiap rute di 320 px. Tombol segarkan katalog diuji ulang setelah perbaikan CSS. Konfirmasi lokasi diperiksa di kode. |
| 07 | Bantuan login mengarahkan pengguna ke admin atau HR. Klik pencarian dan Ctrl/Cmd+K memakai daftar sesuai akses. | Bantuan dan Ctrl+K dibuka di Chrome. Pencarian karyawan tidak muncul untuk akun staf biasa. Belum ada layanan reset mandiri. |
| 08 | Tautan benefit dan dokumen tanpa tujuan disembunyikan. | Pemeriksaan kode dan halaman Aktivitas Kantor. Dokumen dapat ditambahkan kembali setelah ada sumber dan izin akses. |
| 09 | Dialog mengatur fokus awal, siklus Tab, pengembalian fokus dan penguncian gulir. | Di 320 px, fokus mulai pada Tutup menu, tetap di dialog saat Tab dan Shift+Tab lalu kembali ke Buka menu setelah Escape. Escape menutup notifikasi. |
| 10 | Navigasi bawah memakai latar putih solid, teks lebih gelap dan label yang dapat membungkus. | Sampel label nonaktif RGB 49, 65, 88 di putih memberi rasio 10,36 banding 1. |
| 11 | Riwayat struk membuka popup dengan aksi cetak dan tutup. Editor memiliki pintasan pratinjau. | Tiket muncul sekitar 208 px dari atas pada 360 × 740. Pratinjau 58 dan 80 mm tampil dalam layar 320 px. |
| 12 | Kehadiran Tim memakai baris ringkas dengan detail buka-tutup di ponsel dan tabel di desktop. | Chrome membuka detail pada lebar 320 px. |
| 13 | Kasir menampilkan kekurangan uang dan kembalian. | Nominal kosong dan Rp1 tidak dapat dibayar. Transaksi Rp18.000 menampilkan kurang Rp17.999. Uang pas, lebih, QRIS dan transfer mengaktifkan aksi. |
| 14 | Pesan prasyarat untuk kontak, stok dan gudang. Pencarian kosong bisa dibersihkan. | Chrome menampilkan alasan pada data demo. Simulasi gudang kedua menghapus asal dari tujuan. Hapus Pencarian mengosongkan input stok. |
| 15 | Judul halaman, H1, nama aksi dan label formulir diperjelas. | Login dan 28 rute internal masing-masing memiliki satu H1 pada tampilan awal. Uji keyboard dilakukan tanpa pembaca layar. |
| 16 | Foto tersimpan menyediakan ruang 4:3 dan keterangan ketika gagal. | Gambar simulasi tertunda lalu 404 menyisakan ruang 275 × 206 px. Teks gagal tidak terbalik. |
| 17 | Bagian atas dasbor, profil dan aktivitas kantor diringkas. | Tampilan awal diperiksa di empat lebar. Agenda, status dan tindakan utama tampil lebih awal. |
| 18 | Ikon aksi diseragamkan dengan Lucide. Angka dan label kecil diberi ruang, ikon statistik disembunyikan di kartu sempit. | Pemeriksaan kode dan uji ulang dasbor, laporan dan riwayat pada lebar kecil. |
| 19 | Formulir operasional dapat menyaring karyawan dan kontak. Pilihan yang sudah ada tetap ditampilkan saat menyaring. | Simulasi 500 nama sama pada shift, CRM dan tagihan berhasil memilih ID 500 memakai email atau telepon. Footer tetap di layar 320 × 568. |
| 20 | Filter keuangan dibuat sekunder. Anggaran menampilkan periode dan saran dari beban serta anggaran yang pernah dicatat. | Chrome menemukan tiga kategori contoh dan periode di popup anggaran. Tombol bawah terlihat di 320 × 568. |
| 21 | Istilah Laporan SDM, Persetujuan Cuti, Alur Persetujuan dan Menunggu dipakai pada alur terkait. | Pemeriksaan menu, tab cuti, status, judul halaman dan bantuan masuk. |
| 22 | Pencarian aset, proyek, tugas dan tagihan. Sisa serta jatuh tempo mendahului rincian tagihan. | Dari 120 tagihan simulasi, pencarian nomor menghasilkan satu dokumen. Hasil kosong diuji pada tagihan, proyek dan aset. |

## Cakupan uji

- ESLint tanpa peringatan, TypeScript dan Vite production build lulus. PHP 8.4 dan MySQL khusus pengujian menjalankan 17 tes dengan 395 asersi. Pengujian fitur mencakup akses, absensi, cuti, stok, pembayaran dan operasi bisnis.
- Chrome headless lokal menggunakan build produksi, Laravel dan akun demo. Font eksternal dinonaktifkan. Login dan 28 rute internal tidak melebihi lebar dokumen pada 320, 390, 768 dan 1366 px setelah pemuatan. Pemeriksaan tambahan kasir pada 720, 768 dan 1024 px memastikan tombol pembayaran dapat disentuh tanpa tertutup navigasi.
- Pemeriksaan meliputi Beranda HR dan karyawan, Profil, Aktivitas Kantor, Absensi, Riwayat, Cuti, Akses, Kasir, Stok, Struk, Laba Rugi, Kehadiran Tim, Persetujuan, Master Cuti, Karyawan, Organisasi, Lokasi, Alur Persetujuan, Laporan, Gudang, Ruang Saya, Tim, Payroll, Aset, Proyek, CRM, Tagihan dan Pembukuan.
- Chrome hanya mengirim login dan permintaan baca. Simulasi memakai respons sementara di browser. Penyimpanan transaksi dan perubahan hak akses diuji lewat rangkaian tes backend pada basis data uji. Tidak dilakukan deployment.

## Pemeriksaan lengkap Antislop

### 1. Aturan wajib

R-02, R-17, R-36 dan R-38 memandu salinan dan keakuratan data pada 01–05, 17 dan 21. R-03, R-24–27, R-32, R-35, R-39 dan R-40 diperiksa melalui uji navigasi, keyboard, kontras, status gagal dan media pada 06–16. R-23, R-33, R-34 dan R-37 mempertahankan aset SU, pengeditan langsung komponen dan tema yang ada. R-18 dan R-28 tidak berlaku karena tidak ada testimoni atau FAQ.

### 2. Fungsi teknik visual

R-01, R-04, R-06–10, R-12–14, R-19 dan R-22 diterapkan melalui prioritas tombol, ikon konsisten, panel ringkas, hierarki nominal dan pengurangan dekorasi. Gerakan menu mengikuti preferensi pengurangan animasi. Tidak ada ilustrasi tambahan.

### 3. Identitas dan ritme

ENERGY 1, RHYTHM 2, MOTION 1. Monogram SU, navigasi biru gelap, aksi indigo, pencarian bahan resep, satu grup menu ponsel terbuka dan footer popup tetap dipertahankan.

### 4. Kualitas dan konsistensi

R-05, R-11, R-15, R-16, R-20, R-21 dan R-29–31 diperiksa pada penamaan, status, pencarian dan alur di 17–22. Tema terang tetap digunakan. Setiap nomor memiliki bukti atau batas pemeriksaan di atas.

## Batas verifikasi

Emulasi Chrome belum mencakup Safari iOS, Android fisik, keyboard virtual, perbesaran teks sistem, pembaca layar, kamera dan GPS nyata, printer termal atau semua kombinasi hak akses. Sebelum rilis, uji absensi pada ponsel dan cetak struk dari tablet kasir dengan perangkat yang digunakan perusahaan.
