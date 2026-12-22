# Sistem Pelaporan Rujukan Pasien WBP — Kanwil Ditjenpas Banten

Aplikasi web untuk pencatatan dan rekapitulasi rujukan kesehatan Warga Binaan Pemasyarakatan di 12 UPT wilayah Banten.

## Struktur aplikasi
- `login.html` — halaman login terpisah (Supabase Auth).
- `index.html` — dashboard dan modul pelaporan setelah login.
- `styles.css` — desain responsif desktop dan ponsel.
- `config.js` — konfigurasi URL dan public anon key Supabase.
- `schema.sql` — struktur database, 12 UPT, dan Row Level Security (RLS).

## Fitur yang tersedia pada aplikasi
- Dashboard ringkasan total laporan, rujukan darurat, rawat jalan, rawat inap, dan grafik bulanan.
- Input laporan rujukan dengan identitas WBP, tanggal, diagnosa, rumah sakit, jenis rujukan, status perawatan, nomor surat, dan tautan dokumen.
- Data rujukan, pencarian, filter, dan ekspor CSV.
- Rekapitulasi per UPT dan per bulan.
- Pemantauan kelengkapan dokumen.
- Login terpisah dan profil pengguna KANWIL/UPT.
- Pembatasan baca/tulis data melalui kebijakan RLS database.

## Aktivasi backend (wajib sebelum operasional)
1. Buat project Supabase pada akun resmi yang dikelola instansi.
2. Buka SQL Editor, lalu jalankan seluruh isi `schema.sql`.
3. Pada Authentication > Providers, pastikan Email aktif. Nonaktifkan public sign-up.
4. Buat akun petugas di Authentication > Users (Kanwil dan operator 12 UPT).
5. Catat UUID setiap akun. Daftarkan profil pada tabel `profiles` menggunakan contoh SQL di bagian akhir `schema.sql`. Akun UPT harus diberi unit_id yang sesuai; akun Kanwil memakai role KANWIL dan unit_id NULL.
6. Salin Project URL dan anon/public key (bukan service_role key) ke `config.js`.
7. Publikasikan situs melalui hosting HTTPS. Uji akun Kanwil dan minimal dua akun UPT berbeda sebelum penggunaan.

## Keamanan dan batasan
- Jangan memasukkan service_role key, password database, atau kredensial rahasia ke GitHub.
- RLS memisahkan data berdasarkan unit_id untuk akun UPT; akun KANWIL dapat membaca rekap seluruh UPT.
- Akun dibuat administrator; tidak ada pendaftaran mandiri.
- File saat ini menyimpan tautan dokumen, belum mengunggah file ke Storage. Untuk dokumen pasien, gunakan bucket privat dan kebijakan akses khusus setelah ditetapkan.
- Aplikasi belum boleh dipakai untuk data pasien/WBP sebenarnya sebelum backend diaktifkan, kebijakan akses diuji, hosting HTTPS tersedia, dan persetujuan tata kelola keamanan data instansi diperoleh.
- Data kesehatan dan identitas WBP bersifat sangat sensitif. Batasi data yang dicatat pada kebutuhan pelaporan, jangan gunakan akun bersama, dan terapkan retensi serta audit sesuai kebijakan instansi.

## Catatan pengembangan
Aplikasi ini tidak menyertakan akun contoh atau password bawaan. Login hanya berfungsi setelah konfigurasi Supabase dan profil pengguna selesai dibuat.
