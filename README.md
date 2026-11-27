# SeduhLog: PWA Jurnal Seduh Kopi dan Cupping Notes Pribadi

SeduhLog adalah aplikasi jurnal seduh kopi untuk menyimpan resep, profil Biji Kopi, rating, dan cupping notes. Proyek tugas akhir praktikum Pemrograman Perangkat Bergerak ini menggunakan PWA React dan REST API Express sendiri.

## Fitur

- Splash-screen pembuka dengan tiga tahap onboarding, ilustrasi cangkir dan biji yang dianimasikan, serta tata letak responsif untuk ponsel dan desktop.
- Dashboard dengan statistik dan grafik seduhan 8 minggu.
- Pengelolaan koleksi Biji Kopi dan jurnal seduhan, pencarian, filter, pagination, favorit, serta detail data.
- Login dan pendaftaran mandiri dengan ID/password. Akun baru mendapat peran pengguna; akun admin disiapkan terpisah. Pengguna memiliki jurnal dan koleksi pribadi, sedangkan admin diarahkan ke panel pemantauan tanpa koleksi atau daftar seduhan pribadi.
- Seduhan dapat disimpan pribadi atau dibagikan ke halaman komunitas yang hanya bisa dibuka setelah login.
- Panel admin untuk memantau akun, seluruh koleksi Biji Kopi, dan seduhan pengguna. Admin dapat mengatur visibilitas, mengedit, dan mengarsipkan seduhan publik; endpoint jurnal pribadi khusus akun pengguna.
- Arsip untuk Biji Kopi dan Seduhan per akun. Mengarsipkan Biji Kopi mengarsipkan semua Seduhan aktif terkait, baik publik maupun pribadi; mengarsipkan Seduhan saja tidak mengarsipkan Biji Kopinya. Memulihkan Biji Kopi hanya memulihkan Seduhan yang ikut diarsipkan bersamanya.
- Pesan validasi ditampilkan pada kolom terkait dan dirangkum agar pengguna tahu bagian yang perlu diperbaiki.
- Timer resep seduh dengan langkah, rasio, suhu, progress, bunyi, getar, dan dukungan Wake Lock bila tersedia.
- Ilustrasi animasi pada timer yang berubah mengikuti metode seduh dan langkah aktif, termasuk efek menuang, blooming, pengepresan, dan ekstraksi.
- Kalkulator rasio kopi/air, tema terang/gelap/sistem, status online/offline, dan dukungan instalasi PWA. Jika versi baru tersedia, banner pembaruan muncul di seluruh layar (termasuk login); tekan banner untuk memuat ulang aplikasi.
- Tab Profil berisi identitas pengembang; informasi aplikasi dan pengaturan tersedia sebagai halaman terpisah dari Profil.
- API REST Express + Supabase PostgreSQL, validasi Zod, sesi login server-side, dan skrip data contoh.

## Tangkapan layar

Tambahkan tangkapan layar Beranda, Seduhan, Biji Kopi, Timer, dan Profil di sini sebelum pengumpulan.

## Arsitektur

- `client/`: React 18, Vite, React Router, TanStack Query, Tailwind CSS, dan Workbox PWA.
- `server/`: Express 4 REST API, PostgreSQL, Zod, dan Vitest/Supertest.
- Server membutuhkan Supabase PostgreSQL untuk penyimpanan persisten. Autentikasi wajib untuk semua data selain health check dan daftar metode seduh.

## Menjalankan lokal

Prasyarat: Node.js 20+ dan npm.

1. Buat project di Supabase. Buka **Project Settings → Database → Connection string → Transaction pooler**, pilih URI, lalu salin connection string. Transaction pooler direkomendasikan untuk backend serverless. Ganti placeholder password di URI secara lokal; jangan kirim atau commit password.
2. Salin `server/.env.example` menjadi `server/.env`, lalu isi `DATABASE_URL` dengan connection string Supabase. Jangan unggah `.env`.
3. Isi `CLIENT_ORIGIN=http://localhost:5173` dan `NODE_ENV=development` pada `server/.env`. Tabel dan indeks dibuat otomatis saat API pertama kali dijalankan; perintah seed menambahkan akun dan memigrasikan data lama ke akun demo.
4. Salin `client/.env.example` menjadi `client/.env`. Untuk lokal, gunakan `VITE_API_BASE_URL=http://localhost:5000/api`.
5. Dari root project jalankan `npm install`, `npm install --prefix server`, dan `npm install --prefix client`.
6. Untuk data demonstrasi, jalankan `npm run seed --prefix server`. Akun demo: ID `admin`, password `admin123` (admin); ID `user`, password `user12345` (pengguna). Jika login ditolak, pastikan seed dijalankan pada database yang sama dengan `DATABASE_URL` backend. Di produksi, isi `SEED_ADMIN_PASSWORD` dan `SEED_USER_PASSWORD` dengan password kuat minimal 12 karakter sebelum menjalankan seed; password itulah yang berlaku, bukan password demo di atas.
7. Jalankan backend dengan `npm run dev --prefix server` dan frontend pada terminal lain dengan `npm run dev --prefix client`. Buka alamat Vite yang ditampilkan (umumnya `http://localhost:5173`).
8. Jalankan tes dengan `npm test --prefix server` dan `npm test --prefix client`; build frontend dengan `npm run build --prefix client`.

### Endpoint API

Semua endpoint memakai prefix `/api`. Endpoint publik tanpa login: `GET /health`, `GET /methods`, `POST /auth/login`, dan `POST /auth/register`. Pendaftaran mandiri membuat akun berperan `user`; akun admin tetap dibuat melalui seed. Password pendaftaran minimal 8 karakter dan ID harus unik. Sesi aktif dapat mengganti password melalui `PATCH /auth/password` setelah mengirim password saat ini; sesi lain pada akun tersebut dicabut. Endpoint sesi lainnya: `GET /auth/me` dan `POST /auth/logout`. Endpoint koleksi, seduhan pribadi, arsip, favorit, dan statistik hanya untuk akun `user`; admin mendapat 403 dan memakai panel admin untuk pemantauan. `GET /community/brews` menampilkan seduhan publik ke pengguna yang login. Endpoint `/admin/overview` dan `/admin/data` hanya untuk admin; `GET /admin/brews/:id` menyediakan detail seduhan publik untuk moderasi. Admin dapat mengubah visibilitas melalui `PATCH /admin/brews/:id/visibility`, mengelola seduhan publik melalui `PUT /admin/brews/:id`, dan mengarsipkan seduhan publik melalui `DELETE /admin/brews/:id`. Pengarsipan admin dapat dibatalkan dari Arsip oleh pemilik. `DELETE /beans/:id` mengarsipkan Biji Kopi beserta semua Seduhan aktif terkait, publik maupun pribadi; `DELETE /brews/:id` mengarsipkan Seduhan saja. Daftar dan filter menerima query pagination `page` dan `limit`. Error memakai bentuk `{ success, message, errors }`, dengan field dan pesan validasi yang dapat ditampilkan langsung di form.

## Deploy gratis

Urutan deployment:

1. Buat project Supabase dan ambil URI **Transaction pooler** dari **Project Settings → Database → Connection string**. Simpan password database dengan aman.
2. Push perubahan aplikasi ke GitHub. Vercel akan membangun ulang project backend dari repository.
3. Pada project backend Vercel (`seduh-log.vercel.app`), tambahkan `DATABASE_URL` dari Supabase di **Settings → Environment Variables** untuk Production, lalu deploy ulang. Pastikan `CLIENT_ORIGIN` berisi origin frontend Vercel tanpa path. Untuk mengisi data awal, atur `SEED_ADMIN_PASSWORD` dan `SEED_USER_PASSWORD` menjadi password kuat minimal 12 karakter sebelum menjalankan seed produksi.
4. Jika pengguna sudah ada dan hanya perlu menambahkan admin tanpa mengubah password pengguna atau data aplikasi, jalankan `npm run seed:admin --prefix server` dari lingkungan tepercaya yang memakai `DATABASE_URL` produksi, `NODE_ENV=production`, dan `SEED_ADMIN_PASSWORD` unik yang kuat minimal 12 karakter. Perintah ini hanya menambahkan/memperbarui akun admin; tidak menjalankan seed data contoh.
5. Pada project frontend Vercel, pastikan `VITE_API_BASE_URL` mengarah ke backend, misalnya `https://seduh-log.vercel.app/api`, lalu deploy ulang jika nilainya berubah.
6. Setelah deployment selesai, periksa `https://seduh-log.vercel.app/api/health` dan buka aplikasi. Supabase Free dapat memiliki batas penggunaan dan dapat pause saat lama tidak aktif.

## Memasang aplikasi

- Android: buka URL HTTPS menggunakan Chrome, pilih **Pasang aplikasi** atau menu **Tambahkan ke layar utama**.
- iOS: buka URL HTTPS menggunakan Safari, ketuk **Bagikan**, lalu pilih **Tambah ke Layar Utama**.
- PWA dan service worker memerlukan HTTPS (localhost dikecualikan). Kunjungi aplikasi setidaknya sekali saat online untuk cache app shell. Timer dan kalkulator bekerja offline; tulis data membutuhkan koneksi.

## Keputusan Desain

- Pengguna dapat mendaftar sendiri dengan ID dan password; pendaftaran publik selalu membuat peran `user`. Admin tidak memiliki koleksi jurnal pribadi dan hanya memakai panel pemantauan serta moderasi seduhan publik.
- Supabase PostgreSQL digunakan untuk penyimpanan persistensi. Skrip seed memasukkan 17 Biji Kopi dan 50 seduhan contoh hanya ketika database kosong; seed tidak menghapus data yang sudah ada.
- Kredensial demo lokal tersedia di [`AKUN_DEMO.txt`](./AKUN_DEMO.txt); jangan gunakan password demo di produksi.
- Penghapusan biasa memindahkan data ke Arsip. Penghapusan permanen Biji Kopi juga menghapus semua Seduhan terkait dan hanya dapat dilakukan setelah konfirmasi; pemulihan hanya mengembalikan Seduhan yang sebelumnya ikut diarsipkan bersama Biji Kopi tersebut.
- Antarmuka menggunakan bahasa Indonesia dan dirancang mobile-first.
- Informasi pengembang pada Profil dikelola terpusat di `client/src/config/profile.js`.
- Timer menyimpan timestamp saat berjalan, bukan menambahkan durasi berdasarkan jumlah interval, agar tetap akurat saat tab tidak aktif.

## Batasan yang diketahui

- Belum ada sinkronisasi antrean tulis ketika offline; permintaan tulis ditolak dan form tetap berada di layar.
- Grafik menggunakan batang CSS sederhana; tidak memakai pustaka chart.
- Free hosting dapat memiliki cold start, kuota, dan batas kapasitas layanan.
- Lighthouse perlu diukur pada URL deployment dan perangkat sasaran; hasil dapat berbeda menurut jaringan/perangkat.
- Ikon PNG instalasi dibuat dari `client/public/logo.svg` menggunakan `npm run generate-pwa-assets --prefix client`.

## Profil aplikasi

Judul TA: **SeduhLog: PWA Jurnal Seduh Kopi dan Cupping Notes Pribadi**  
Repositori aplikasi (tautan awal): https://github.com/zhura24/seduhlog
