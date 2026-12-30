# 📝 Aplikasi Pencatatan Absensi Sederhana

Aplikasi berbasis web sederhana untuk mencatat kehadiran secara cepat dan mudah, dilengkapi dengan fitur export laporan ke dalam format PDF yang siap cetak. Aplikasi ini dirancang agar dapat berjalan langsung di peramban (browser) tanpa memerlukan setup server yang rumit.

## ✨ Fitur Utama

- **Pencatatan Cepat:** Mencatat nama dan status kehadiran (Hadir, Tidak Hadir, Izin, Sakit).
- **Pencatat Waktu Otomatis:** Sistem akan otomatis mencatat jam (HH:MM) saat data ditambahkan untuk mereka yang berstatus "Hadir".
- **Judul Laporan Kustom:** Terdapat input "Jenis Sambung" (misal: Shift Pagi, Sesi 1) yang akan dijadikan judul utama pada laporan PDF.
- **Auto Capitalize:** Otomatis mengubah format nama menjadi huruf kapital di awal kata (Capitalize) baik di tampilan web maupun laporan PDF.
- **Export PDF Siap Cetak:** Menghasilkan dokumen PDF berisikan tanggal laporan dan tabel bergaris (border) hitam-putih yang rapi dan profesional.
- **Manajemen Data:** Fitur untuk menghapus baris data tertentu atau menghapus seluruh data sekaligus.
- **Responsif:** Tampilan user interface yang modern dan menyesuaikan dengan layar perangkat (PC/Mobile).

## Teknologi yang Digunakan

Aplikasi ini menggunakan HTML5, vanilla JavaScript, Alpine.js, Tailwind CSS yang di-compile lokal, Supabase JS, SweetAlert2, dan html2pdf.js. Vendor browser disimpan di folder `vendors`.

## Build dan Jalankan

1. Install dependencies dengan `pnpm install`.
2. Salin `.env.example` menjadi `.env` dan isi `SUPABASE_URL` serta `SUPABASE_ANON_KEY` jika menggunakan Supabase.
3. Jalankan `pnpm build` untuk membuat aset produksi di `vendors`.
4. Jalankan development server dengan `pnpm dev`.
5. Untuk production, workflow `.github/workflows/build.yml` akan build dan deploy ke GitHub Pages setiap push ke `master`.

## Struktur Source

File aplikasi berada di `src/`, dengan komponen login di `src/login-component/`. `index.html`, `sw.js`, dan `manifest.json` tetap di root.

## GitHub Pages

Atur **Settings → Pages → Build and deployment → Source → GitHub Actions**. Tambahkan repository secrets `SUPABASE_URL` dan `SUPABASE_ANON_KEY`. Workflow akan generate `vendors/config.js` dan deploy folder `dist`; jangan gunakan service-role key.

Vendor menggunakan versi package pada URL asset. File aplikasi, Tailwind, dan config menggunakan placeholder `BUILD_SHA`, yang diganti workflow dengan commit SHA saat menyiapkan `dist`.

## Catatan Penting

- **Penyimpanan Sementara:** Aplikasi ini menggunakan memori sementara (state) pada browser. Artinya, **jika Anda merefresh (F5) atau menutup tab halaman, semua data absensi yang belum di-export akan hilang.** Pastikan untuk selalu melakukan "Export PDF" jika pendataan sudah selesai.
- Laporan PDF dirancang dengan layout khusus yang terpisah dari tampilan web agar hasil cetakan tetap bersih (tanpa tombol aksi, warna latar yang tidak perlu, atau form input).

---
*Dibuat untuk memudahkan pencatatan absensi harian secara praktis dan efisien.*
