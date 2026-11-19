# SakuRapi: Asisten Keuangan Pribadi (Android, iPhone & PC)

Aplikasi asisten keuangan full-stack berbasis Web & PWA (Progressive Web App) dengan antarmuka Bahasa Indonesia, mata uang Rupiah (`Rp`), mode Terang & Gelap, animasi interaktif, alarm suara batas belanja harian, penyimpanan lokal SQLite, dan sinkronisasi otomatis ke Google Spreadsheet.

## Fitur Utama

- **Dompet & Kekayaan Bersih**: Kelola rekening bank, dompet digital (GoPay, OVO, DANA, SeaBank), uang tunai, serta kartu kredit dalam tampilan saku kulit sage-green dengan kartu yang dapat dibuka-tutup dan tombol sembunyikan saldo.
- **Alarm Budget Harian (Suara & Notifikasi)**: Tetapkan batas belanja harian maksimal. Saat pengeluaran hari ini mencapai 80% muncul peringatan lembut, dan ketika mencapai atau melewati 100% langsung membunyikan alarm Web Audio API serta menampilkan dialog peringatan batas harian.
- **Anggaran Bulanan**: Pantau persentase pemakaian anggaran lewat gauge setengah lingkaran dan batas per kategori.
- **Target Tabungan**: Kelola target seperti Dana Darurat, Liburan, atau Perangkat Kerja dengan setoran langsung dari dompet sumber dana.
- **Analisa Dashboard**: Grafik gelembung alokasi aset, grafik tren belanja harian 14 hari terhadap batas maksimal, komposisi kategori pengeluaran, dan arus kas pemasukan vs pengeluaran 6 bulan.
- **Sinkronisasi Google Spreadsheet (2 Mode)**:
  1. **Google Apps Script Webhook**: Cukup salin berkas `google-sheets/Code.gs` ke Spreadsheet Anda (2 menit, tanpa Google Cloud Console).
  2. **Google Sheets API v4**: Menggunakan Service Account JSON untuk integrasi cloud langsung.
- **Dukungan Lintas Perangkat (Android, iPhone, PC)**: Responsif penuh dari layar HP 360px, tablet, hingga desktop, serta dapat dipasang ke Layar Utama (Add to Home Screen / Install PWA).

## Cara Menjalankan di PC

1. Pastikan Node.js v22+ terpasang.
2. Masuk ke folder proyek:
   ```bash
   cd C:\Users\DRM.Creative\.gemini\antigravity\scratch\sakurapi
   ```
3. Jalankan mode produksi (backend + frontend dalam satu port `4000`):
   ```bash
   npm.cmd run build
   npm.cmd run start
   ```
4. Buka browser di PC ke `http://localhost:4000`.
5. Untuk mode pengembangan (hot reload Vite):
   ```bash
   npm.cmd run dev
   ```

## Cara Membuka di Android & iPhone (Wi-Fi Lokal)

Saat Anda menjalankan `npm.cmd run start`, terminal otomatis menampilkan alamat jaringan lokal (misalnya `http://192.168.1.15:4000`).
- **Android (Chrome)**: Buka alamat tersebut di Chrome, ketuk menu tiga titik di kanan atas, lalu pilih **Tambahkan ke Layar Utama** atau **Install app**.
- **iPhone / iPad (Safari)**: Buka alamat tersebut di Safari, ketuk tombol **Share** di bawah layar, lalu pilih **Tambah ke Layar Utama (Add to Home Screen)**.

Catatan: Jika ingin akses dari luar jaringan Wi-Fi rumah/kantor (misalnya pakai data seluler di mana saja) sekaligus mendukung notifikasi penuh & PWA HTTPS, deploy proyek ini dengan Docker (`Dockerfile`) atau Blueprint `render.yaml` ke Render / Railway / VPS dengan persistent disk pada `/app/data`.

## Cara Menghubungkan Google Spreadsheet

1. Buka Google Spreadsheet baru di browser Anda (`sheets.new`).
2. Klik menu **Extensions -> Apps Script**.
3. Di aplikasi SakuRapi, buka tab **Pengaturan -> Sinkronisasi Google Spreadsheet**, pilih **Google Apps Script Webhook**, lalu klik **Salin Kode Code.gs**.
4. Tempel kode ke editor Apps Script, simpan, lalu klik **Deploy -> New deployment -> Web app**.
5. Pilih **Execute as: Me** dan **Who has access: Anyone**, lalu salin URL Web App (`https://script.google.com/macros/s/.../exec`).
6. Tempel URL tersebut ke menu Pengaturan di SakuRapi, klik **Simpan Semua Pengaturan**, lalu klik **Tes Koneksi** dan **Kirim Semua Data ke Sheets**.
