# SatuUsaha ERP

Proyek Laravel 13, Inertia 3, React 19, TypeScript dan MySQL 8. Laravel menangani autentikasi sesi, CSRF, hak akses, navigasi Inertia, serta endpoint JSON di `routes/web.php`. Folder ini mandiri. Anda bisa menjalankannya tanpa Express atau PostgreSQL.

- **HRIS** mencakup absensi WFO/WFA, foto privat, radius kantor, cuti bertingkat, kuota, karyawan, divisi, jabatan, agenda, pengumuman dan laporan.
- **POS** mencakup kasir, bahan, riwayat stok, resep, perhitungan HPP, riwayat penjualan dan cetak ulang struk.
  - Di **Stok & Produk → Bahan**, pilih **Atur Stok** untuk mencatat stok masuk, keluar, atau memasukkan jumlah fisik akhir saat penyesuaian. Perubahan berlaku untuk stok utama POS.
  - Pilih **Riwayat** pada bahan atau buka **Riwayat Stok** untuk semua bahan. Filter tersedia berdasarkan bahan, jenis transaksi, dan rentang tanggal WIB. Di ponsel, ketuk **Filter** untuk membuka pilihan.
  - Di **Produk & Resep**, cari dan pilih bahan, lalu masukkan jumlah sesuai satuan untuk satu produk. Gunakan ikon tempat sampah untuk menghapus bahan dari resep.
- **Accounting** menghitung laba bersih dari penjualan dikurangi HPP, ditambah pendapatan lain dan dikurangi beban.
- **Peran & Akses** mengatur beberapa peran per akun, izin per modul, status akun dan riwayat perubahan.

## Menjalankan di Windows

Siapkan PHP minimal 8.3 (diuji dengan PHP 8.4.28) dengan ekstensi Laravel, termasuk PDO MySQL, fileinfo dan mbstring, Composer 2, Node.js (diuji dengan 26.12.1), npm dan MySQL 8. Jalankan perintah dari folder `laravel_erp`.

Jika PHP bawaan XAMPP masih 8.2, aktifkan PHP 8.4 lokal proyek dengan perintah berikut di setiap terminal PowerShell baru. Pengaturan hanya berlaku di terminal tersebut. Folder `.runtime` diabaikan Git. Pada komputer lain, pasang PHP 8.3 atau lebih baru dan pastikan `php -v` sudah menampilkan versi yang sesuai.

```powershell
if (Test-Path .runtime/php84/php.exe) { $env:Path = "$(Resolve-Path .runtime/php84);$env:Path" }
php -v
```

Pasang dependensi menggunakan versi dari kedua lockfile.

```powershell
composer install
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Pada instalasi baru, jalankan `php artisan key:generate` jika `APP_KEY` masih kosong. Pertahankan kunci yang sudah dipakai. Buat database kosong melalui MySQL.

```sql
CREATE DATABASE satuusaha CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Sesuaikan nilai berikut di `.env` sesuai server MySQL Anda.

```dotenv
APP_ENV=local
APP_URL=http://127.0.0.1:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=satuusaha
DB_USERNAME=root
DB_PASSWORD=
```

```powershell
php artisan config:clear
php artisan view:clear
php artisan migrate
```

Migrasi membuat tabel, peran bawaan, jenis cuti dan pengaturan struk. Data PostgreSQL lama tidak disalin. Pilih salah satu cara untuk membuat pengguna pertama.

- Untuk demo lokal, jalankan `php artisan db:seed`. Seeder hanya berjalan di lingkungan local atau testing dan melewati database yang sudah memiliki pengguna.
- Untuk instalasi tanpa data demo, jalankan `php artisan erp:admin`. Masukkan nama, email dan kata sandi Superadmin. Tambahkan divisi, jabatan, lokasi kantor dan karyawan melalui menu HRIS. Berikan izin melalui Peran & Akses.

Jalankan `composer run dev` atau buka dua terminal untuk `php artisan serve` dan `npm run dev`. Buka [halaman login](http://127.0.0.1:8000/login). Akses aplikasi melalui URL Laravel. Zona waktu aplikasi Asia/Jakarta.

## Pembaruan dari Laravel 12 dan Inertia 2

Aktifkan PHP yang kompatibel, kemudian jalankan `composer install`, `npm ci`, `php artisan config:clear`, `php artisan view:clear` dan `npm run build`. Langkah `view:clear` memastikan Blade menyajikan data halaman dalam format Inertia 3. Jalankan ulang server Laravel dan Vite jika sebelumnya aktif. Skema MySQL tetap sama. Pertahankan `.env`, `APP_KEY` dan data yang sudah ada.

## Akun demo lokal

Tombol **Pilih akun demo** tampil ketika `APP_ENV=local` dan Vite berjalan dengan `npm run dev` dalam mode development. Klik satu akun untuk masuk. Build produksi tidak menyertakan pemilih akun. Semua akun tetap melewati autentikasi Laravel.

| Peran | Nama | Email | Kata sandi | Contoh pengujian |
|---|---|---|---|---|
| Superadmin | Siti Rahayu | `hr@company.com` | `hr123` | Peran & Akses, seluruh modul |
| Pengelola HRIS | Nadia Pratiwi | `hris@company.com` | `password123` | Data Karyawan, Kehadiran, Cuti & Approval |
| Kasir | Dewi Putri | `dewi@company.com` | `password123` | Kasir dan cetak ulang struk sendiri |
| Pengelola Stok | Rizky Wijaya | `stock@company.com` | `password123` | Stok & Produk, mutasi, bahan dan resep |
| Keuangan | Maya Lestari | `finance@company.com` | `password123` | Laba Rugi & Catatan, tambah pendapatan atau beban |
| Pembaca Laporan | Andi Saputra | `viewer@company.com` | `password123` | People Analytics dan Laba Rugi & Catatan, hanya baca |
| Karyawan | Budi Santoso | `user@company.com` | `password123` | Cuti & Izin dengan contoh pengajuan |
| Karyawan | Ahmad Fauzi | `ahmad@company.com` | `password123` | Riwayat Kehadiran dengan contoh absensi |
| Karyawan | Reza Firmansyah | `reza@company.com` | `password123` | Karyawan divisi Finance tanpa akses Accounting |

Data kedai memuat 8 bahan, 5 produk, 6 transaksi dan 4 catatan keuangan. Pada tanggal seeding, penjualan Rp278.000, HPP Rp85.200, pendapatan lain Rp75.000 dan beban Rp80.000 menghasilkan laba bersih **Rp187.800**. Cuti Budi yang pending memerlukan dua persetujuan. Kuota dipotong saat persetujuan terakhir.

Untuk absensi, izinkan akses kamera dan lokasi browser. Gunakan localhost, 127.0.0.1 atau HTTPS. Sesuaikan koordinat kantor sebelum mencoba WFO. Foto tersimpan di penyimpanan privat Laravel. Untuk struk, pasang printer di sistem operasi, sesuaikan ukuran 58 atau 80 mm dan teks di pengaturan struk, lalu pilih printer pada dialog cetak browser.

## Peran & Akses

Masuk sebagai Superadmin dan buka **Peran & Akses** di sidebar atau **Akses** di navigasi bawah. Akun Administrator penuh yang sudah ada tetap memakai ID internal `admin`. Labelnya sekarang Superadmin dan tidak perlu migrasi atau seeding ulang.

- **Karyawan** — Cari nama, email atau divisi. Filter berdasarkan peran, status akun dan izin. Filter izin hanya menampilkan akun aktif dengan izin tersebut.
- **Atur akses** — Pilih satu atau beberapa peran, cek izin gabungan dan atur status akun. Perubahan status dan pemberian atau pencabutan Superadmin memerlukan konfirmasi. Peran Superadmin berdiri sendiri. Anda tidak dapat mengubah akses akun sendiri.
- **Atur peran** — Centang akun atau pilih hasil pencarian (maksimal 100 per tindakan). Pilih tambah atau cabut, periksa daftar akun terdampak lalu konfirmasi. Peran lain dan status akun dipertahankan. Superadmin dikecualikan dari perubahan massal.
- **Peran** — Buat peran sesuai tugas atau gunakan Salin izin dari peran yang tersedia. Peran bawaan dilindungi. Peran kustom hanya bisa dihapus setelah dilepas dari semua akun.
- **Riwayat** — Periksa 50 perubahan terakhir termasuk pelaksana, waktu, serta kondisi sebelum dan sesudah per akun.

Kasir dapat membuka **Kasir** dari navigasi bawah pada tablet atau ponsel. Katalog dan keranjang tampil berdampingan mulai lebar 720 piksel. Pada layar kecil, pilih produk lalu gunakan tombol Keranjang untuk menuju pembayaran. Untuk perangkat lain, gunakan URL server yang dapat diakses perangkat. Gunakan HTTPS untuk akses kamera dan lokasi.

## Modul operasional tambahan

Pada instalasi lama, cadangkan database, jalankan `php artisan migrate`, `php artisan optimize:clear`, `npm ci` dan `npm run build`. Perintah migrasi menambah tabel tanpa mengganti data yang sudah ada. Rollback migrasi modul akan menghapus data tabel tambahan. Jangan jalankan rollback di produksi tanpa rencana pemulihan. Seeder hanya untuk instalasi demo yang kosong.

**Superadmin** memperoleh seluruh menu baru. Untuk akun lain, buka **Peran & Akses → Buat peran**, pilih izin sesuai tanggung jawab dan tetapkan ke karyawan. Izin baru tidak otomatis diberikan ke peran lama. Semua akun aktif mempunyai menu **Jadwal, tugas & slip** untuk data sendiri. Tombol lonceng menunjukkan tugas terbuka, klaim dan cuti menunggu keputusan, serta tagihan lewat tempo sesuai izin. Pengingat ini hanya di dalam aplikasi.

| Menu | Izin | Alur penggunaan |
|---|---|---|
| Shift, klaim & KPI | `team` | Atur satu shift dalam satu hari WIB. Jadwal menentukan toleransi masuk 10 menit. Tanpa shift, batas tetap 08.10. Tinjau lembur dan reimbursement. Tetapkan indikator, target, realisasi dan ulasan. |
| Payroll & slip gaji | `payroll` | Pilih bulan, buat draf per karyawan, tinjau rincian dan konfirmasi hanya setelah pembayaran dilakukan di luar aplikasi. |
| Gudang & transfer | `warehouses` | Buat gudang dan transfer bahan antar lokasi. Gudang Stok POS adalah stok aktif kasir. Pemindahan tidak mengubah total persediaan. |
| Aset perusahaan | `assets` | Catat kode, tanggal perolehan dan nilai. Pilih pemegang saat serah terima atau kosongkan untuk pengembalian. |
| Proyek & tugas | `projects` | Buat proyek dan tugas dengan penanggung jawab serta tenggat. Karyawan memperbarui tugas sendiri dari menu pribadi. |
| CRM & peluang | `crm` | Tambah kontak dan nilai peluang, tentukan tanggal tindak lanjut, ubah tahap hingga berhasil atau gagal. |
| Invoice & tagihan | `billing` | Buat invoice dari peluang berhasil atau tagihan manual. Kontak pelanggan menghasilkan piutang dan pemasok menghasilkan utang. Bisa mencatat pembayaran sebagian, melihat riwayat serta mencetak dokumen. |
| Pembukuan & anggaran | `ledger` | Lihat daftar akun, jurnal otomatis, buku besar, neraca sederhana, arus kas dan anggaran bulanan. Izin ini juga mengizinkan jurnal penyesuaian dan pengaturan anggaran. |

### Persediaan lintas gudang

Saldo yang sudah ada tetap berada di **Stok POS**. Tambahkan lokasi lain di **Gudang & transfer**. Pilih bahan, gudang asal, tujuan, jumlah dalam satuan dasar dan catatan. Kasir hanya dapat menjual stok POS. Transfer dari gudang lain ke Stok POS sebelum menjual bahan tersebut. Transfer tidak membuat beban atau pendapatan. Riwayat menampilkan 100 transfer terakhir. Jika harus me-rollback migrasi gudang, seluruh stok tambahan harus dikembalikan ke Stok POS terlebih dahulu dan riwayat perlu dicadangkan.

### Mengelola payroll bulanan

1. Dengan akses `payroll`, buka **Payroll & Slip Gaji → Master Gaji**. Cari karyawan dan pilih **Atur gaji**. Isi gaji pokok, tunjangan dan potongan rutin. Perubahan master berlaku untuk draf baru.
2. Pilih periode, selesaikan persetujuan klaim lalu pilih maksimal 100 karyawan yang siap. Buat draf bersama. Bila satu data gagal, seluruh kelompok dibatalkan. Untuk THR atau pesangon gunakan draf individual.
3. Periksa rincian dan total bulan tersebut. Gunakan filter status dan ekspor CSV untuk rekonsiliasi. Simpan berkas gaji secara privat.
4. Setelah transfer dilakukan di luar aplikasi, konfirmasi pembayaran per slip. Karyawan dapat membuka slip yang sudah dibayar melalui **Ruang Saya**.

### Batasan payroll dan laporan

- Lembur memakai nominal yang diajukan dan disetujui. Durasi dicatat sebagai referensi. Semua klaim bulan tersebut harus diputuskan sebelum pembuatan draf. Klaim sendiri tidak dapat disetujui oleh pengaju.
- Gaji diterima = pokok + tunjangan + THR + pesangon + lembur + reimbursement − PPh 21 − BPJS Kesehatan − BPJS Ketenagakerjaan − potongan lain. Pajak, iuran dan komponen selain klaim diisi manual. Kehadiran dan cuti adalah rekap saat draf dibuat. Tidak ada kalkulasi kepatuhan pajak, transfer bank, atau pemotongan otomatis karena absensi.
- Satu slip per karyawan per bulan. Batalkan draf sebelum mengubah komponen atau menambahkan klaim. Setelah konfirmasi, slip terkunci dan terlihat oleh karyawan. Pembayaran diri sendiri harus dicatat pengelola lain. Gunakan Cetak / PDF dan pilih simpan sebagai PDF di browser.
- Laba rugi memakai nominal bersih payroll pada hari konfirmasi. Setoran potongan belum dijurnal otomatis. Invoice dan tagihan hanya memengaruhi laporan saat dibayar. Hindari menduplikasi transaksi POS atau memasukkan tagihan pembelian persediaan sebagai beban pemasok.
- Jurnal POS merekap per hari dan metode pembayaran dengan HPP saat penjualan. Transaksi tunai dan catatan manual melalui kas, QRIS dan transfer POS melalui bank. Saldo awal, perolehan aset serta penambahan persediaan harus dijurnal manual. Daftar akun masih tetap. Anggaran mengikuti nama kategori beban bulanan. Neraca merupakan ringkasan internal, belum memasukkan piutang dan utang terbuka.
- Periode memakai zona waktu Asia/Jakarta. Shift lintas tengah malam, konsolidasi multi-perusahaan dan pemisahan hak akses per cabang belum tersedia.

### Skenario demo lokal

1. Masuk sebagai Budi. Buka Jadwal, tugas & slip untuk melihat jadwal, pengajuan lembur Rp50.000, tugas peluncuran menu baru, KPI dan tablet operasional.
2. Masuk sebagai Superadmin. Dari lonceng buka pengajuan, setujui lembur, lalu buat draf slip Budi dengan gaji pokok Rp4.500.000 dan komponen manual lain nol. Nilai diterima Rp4.550.000. Simulasikan pembayaran hanya di database uji. Masuk kembali sebagai Budi untuk melihat slip.
3. Di Invoice & tagihan pilih Invoice dari CRM untuk peluang Studio Pagi. Catat pembayaran sebagian. Periksa sisa piutang, jurnal, dan dampak pada laba rugi. Bandingkan beban Listrik dengan anggaran pada periode seeding.

## Pengujian

Buat database MySQL kosong khusus bernama `satuusaha_test`. Salin `.env` ke `.env.testing` jika belum ada lalu atur `APP_ENV=testing`, `DB_DATABASE=satuusaha_test` dan kredensial MySQL pengujian. Pastikan tidak ada override DB_URL atau variabel sistem yang mengarah ke database operasional.

```powershell
php artisan config:clear
php artisan migrate --env=testing
php artisan test
npm run lint
npm run build
```

Tes menjalankan seeder di dalam transaksi jika database uji masih kosong. Perubahan masing-masing tes di-rollback. Gunakan database khusus tanpa transaksi manual agar nilai pengujian konsisten.

## PWA dan kasir offline

Gunakan satu domain HTTPS dengan aplikasi di root. Untuk pengujian lokal gunakan localhost. Jalankan `php artisan migrate` pada basis data tujuan setelah pencadangan. Migrasi menambah tabel profil payroll dan konflik sinkronisasi. Jalankan `npm ci` dan `npm run build` sebelum mencoba kasir, termasuk ketika ERP menggunakan server Vite lokal.

Pada shared hosting, unggah seluruh hasil `public/build` beserta manifest build. Jangan unggah `public/hot`. Pastikan `/sw.js` dan `/kasir` dilayani Laravel, kedua berkas .webmanifest dapat diakses dan cache hosting tidak menyimpan sesi, halaman privat atau API. Pertahankan `APP_KEY` untuk pemulihan PIN dan validasi transaksi lama. Sinkronkan semua perangkat sebelum mengganti domain atau kunci aplikasi.

### Aktivasi tablet

1. Saat online, masuk dengan akun berizin kasir. Dari POS pilih **Kasir Offline · Aktivasi & Sinkronisasi** atau buka `/kasir`. Pasang lewat menu browser **Instal aplikasi** atau **Tambahkan ke Layar Utama**. Buka ikon tersebut dan login kembali bila penyimpanan aplikasi terpisah dari browser.
2. Di perangkat dan profil browser yang akan dipakai, konfirmasi kata sandi dan buat PIN pribadi enam digit. Tunggu tulisan **Siap offline sampai**. Coba buka ulang `/kasir` tanpa jaringan sebelum mulai berjualan.
3. Saat internet putus, buka ikon kasir, pilih akun dan masukkan PIN. Pilih produk, isi uang diterima dan catat pembayaran tunai. Struk lokal bisa dicetak jika perangkat mendukung. QRIS dan transfer memerlukan POS online.
4. Batas penggunaan offline adalah 24 jam sejak verifikasi katalog terakhir. Kasir terkunci setelah lima menit tidak aktif. Lima kesalahan PIN mengharuskan pengaturan ulang saat online dengan akun dan kata sandi yang sama. Perubahan hak akses baru dapat diperiksa ketika ada koneksi. Gunakan perangkat tepercaya dengan kunci layar dan waktu otomatis.

### Rekonsiliasi

- Biarkan kasir terbuka dan tidak terkunci ketika internet kembali. Sinkronisasi dicoba saat dibuka, setelah pembayaran, saat tersambung kembali dan setiap menit. Jika sesi habis, login ke ERP dengan akun yang sama lalu pilih **Sinkronkan**. Sebelum tutup shift, periksa **Riwayat & antrean** sampai tidak ada transaksi tertunda.
- Stok lokal hanya memperhitungkan katalog terakhir dan penjualan pada perangkat itu. Stok pusat dan accounting diperbarui ketika server menerima transaksi. Jika respons hilang, ulangi sinkronisasi dengan transaksi yang sama. Jangan masukkan penjualan kedua.
- Jika stok tidak cukup, harga atau resep berubah, hubungi pengelola stok untuk memeriksa konflik di persediaan. Setelah data sesuai, tekan **Sinkronkan** di perangkat asal. Konflik tidak otomatis mengubah harga atau memaksa stok negatif.
- Hanya layar kasir yang bekerja offline. Katalog, keranjang dan antrean tersimpan terenkripsi di browser. Service worker tidak menyimpan respons API maupun halaman HR dan payroll. Hindari mode privat dan penggunaan beberapa tab kasir. Jangan hapus data situs, mencopot aplikasi atau mengganti perangkat sebelum antrean kosong. Hilangnya penyimpanan lokal dapat menghilangkan transaksi yang belum terkirim.

## Produksi

Gunakan database baru tanpa akun demo, `APP_ENV=production`, `APP_DEBUG=false`, HTTPS dan kredensial MySQL khusus. Menyembunyikan pemilih akun tidak menonaktifkan pengguna yang sudah dibuat. Arahkan document root ke `public`, izinkan penulisan di `storage` serta `bootstrap/cache`, jalankan `npm ci`, `npm run build`, `php artisan migrate --force` dan buat admin pertama dengan `php artisan erp:admin`. Cadangkan database dan foto privat sebelum pembaruan.
