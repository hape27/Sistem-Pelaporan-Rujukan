# Sistem Pelaporan Rujukan Pasien WBP — Kanwil Ditjenpas Banten

Aplikasi pencatatan dan rekapitulasi rujukan kesehatan WBP pada 12 UPT wilayah Banten. Backend yang sedang disiapkan menggunakan Google Apps Script, Google Sheets, dan Google Drive milik pemilik akun Gmail.

## Struktur repository
- `apps-script/Code.gs` — backend: autentikasi aplikasi, pembatasan akses per UPT, pengelolaan laporan, audit aktivitas, dan dokumen Drive.
- `apps-script/index.html` — dashboard dan modul aplikasi.
- `apps-script/login.html` — halaman login.
- `apps-script/styles.html` — tampilan responsif.
- `apps-script/appsscript.json` — konfigurasi runtime dan izin layanan.
- File pada root (`index.html`, `login.html`, `config.js`, `schema.sql`) merupakan versi Supabase sebelumnya; jangan digunakan untuk deployment Apps Script yang baru.

## Penyimpanan
Aplikasi diarahkan ke spreadsheet yang sudah diberikan:
`https://docs.google.com/spreadsheets/d/1jmNRz8x9UGqeBo94PFqn-qm6-W7s-5YQ/edit`

Saat fungsi setup dijalankan, aplikasi menambahkan tab khusus dengan awalan `APP_`:
- `APP_Pengguna` — akun Kanwil dan operator UPT.
- `APP_UPT` — daftar 12 UPT.
- `APP_Rujukan` — data laporan rujukan.
- `APP_LogAktivitas` — catatan login, input, hapus, dan perubahan kata sandi.

Tab lama pada spreadsheet tidak dihapus atau ditimpa. Data lama di tab lain belum otomatis diimpor ke tab aplikasi. Dokumen pendukung disimpan dalam folder Google Drive privat yang dibuat saat setup.

## Cara aktivasi awal
1. Buka spreadsheet yang sama menggunakan Gmail pemilik penyimpanan.
2. Pilih **Ekstensi > Apps Script**. Ini membuat project Apps Script yang terikat pada spreadsheet tersebut.
3. Pada editor Apps Script, tambahkan file script bernama `Code.gs`, lalu salin isi `apps-script/Code.gs` dari repository.
4. Tambahkan file HTML bernama `index`, `login`, dan `styles`; salin masing-masing dari file dengan nama sama pada folder `apps-script` di repository. Pada Apps Script, nama file HTML ditulis tanpa akhiran `.html`.
5. Simpan project. Dari dropdown fungsi, pilih `setupRujukanApp`, lalu tekan **Run**. Berikan izin Google Sheets dan Google Drive saat diminta.
6. Buka **Execution log**. Simpan username dan password sementara KANWIL yang dicetak oleh fungsi setup. Jangan kirim password itu ke chat atau GitHub. Setelah login pertama, segera ganti dengan kata sandi pribadi minimal 12 karakter.
7. Setelah setup berhasil, pilih **Deploy > New deployment > Web app**. Pilih **Execute as: Me**. Batasi akses web app pada pengguna yang memang akan memakai aplikasi sesuai opsi yang tersedia pada akun Google Anda. Jangan bagikan spreadsheet sebagai Editor kepada operator UPT.
8. Salin URL deployment untuk membuka aplikasi.

## Pengelolaan akun
- Akun pertama adalah KANWIL. Setelah masuk, menu **Pengguna** digunakan untuk membuat akun operator per UPT.
- Setiap operator menggunakan username dan kata sandi aplikasi, bukan akses langsung ke spreadsheet.
- Kata sandi baru minimal 12 karakter dan pengguna baru diminta menggantinya pada login pertama.
- Aplikasi memeriksa peran di sisi server: akun UPT hanya menerima data UPT-nya, akun KANWIL dapat melihat seluruh UPT.

## Batasan dan keamanan
- Script berjalan sebagai pemilik agar dapat menulis ke spreadsheet dan Drive. Karena itu, jangan mengubah kode pemeriksaan sesi dan peran, jangan membagikan akses Editor Apps Script, dan jangan membagikan spreadsheet kepada operator UPT.
- Login aplikasi memakai username/kata sandi tersendiri. Karena web app dijalankan sebagai pemilik, aplikasi tidak mengandalkan pembacaan alamat Gmail pengunjung sebagai identitas.
- Dokumen Drive dibuat privat; file hanya dapat diminta melalui fungsi server setelah pemeriksaan hak akses.
- Google Apps Script memiliki kuota dan batas eksekusi yang berbeda menurut jenis akun dan dapat berubah. Aplikasi ini lebih sesuai untuk penggunaan internal berskala terbatas daripada sistem rekam medis berskala besar.
- Data kesehatan dan identitas WBP sangat sensitif. Sebelum penggunaan nyata, minta persetujuan tata kelola/keamanan informasi instansi, batasi isian pada kebutuhan pelaporan, gunakan kata sandi unik, dan uji pembatasan akun UPT dengan data uji terlebih dahulu.
- Setup ini tidak menghapus tab lama, tetapi juga belum memindahkan data lama ke tab `APP_Rujukan`.

## Status
Kode Apps Script sudah disimpan di repository. Aplikasi belum aktif sampai pemilik Gmail menjalankan setup, memberikan izin, membuat akun operator, dan melakukan deployment. URL web app hanya akan tersedia setelah deployment dilakukan oleh pemilik akun.
