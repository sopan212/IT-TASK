# IT Support Logbook & Asset Inventory — MBA FEB UGM Jakarta

Aplikasi *mobile-first* untuk pencatatan pekerjaan harian IT Support, dokumentasi foto bukti selesai tugas, inventaris **Data Aset IT** (termasuk impor `.csv` / `.xlsx` dari Google Form / SIMAK UGM), serta ekspor laporan bulanan Excel (`.xlsx`).

## Fitur Utama
- **Login Single-User (Tanpa Daftar)**: Google Sign-In terkunci hanya untuk 1 email administrator terdaftar (`VITE_ALLOWED_EMAIL` + `firestore.rules`).
- **Log Pekerjaan IT Support**: Pencatatan tugas berbasis ITSM/ITIL, template cepat MBA UGM Jakarta, filter periode bulanan, kategori, status, bagian/departemen, pagination 10 item/halaman, dan foto bukti selesai tugas terkompresi.
- **Data Aset IT**: Inventaris perangkat, riwayat perbaikan per aset, foto aset opsional, impor CSV/Excel format SIMAK/Google Form, dan ekspor Excel inventaris aset.
- **Export Laporan Bulanan (`.xlsx`)**: Workbook multi-sheet (*Ringkasan Bulanan*, *Log Detail Pekerjaan*, *Tindak Lanjut & Pending*, dan *Lampiran Foto Tugas*).

## Menjalankan Secara Lokal
1. Salin `.env.example` menjadi `.env` dan isi `VITE_ALLOWED_EMAIL`:
   ```bash
   cp .env.example .env
   ```
2. Pasang dependensi & jalankan server dev:
   ```bash
   npm install
   npm run dev
   ```
3. Build produksi & deploy Firebase:
   ```bash
   npm run build
   npx -y firebase-tools@latest deploy
   ```
