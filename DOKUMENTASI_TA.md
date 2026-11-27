# Dokumentasi Proyek Tugas Akhir Praktikum

## SeduhLog: PWA Jurnal Seduh Kopi dan Cupping Notes Pribadi

Dokumen ini merangkum tujuan aplikasi, fitur yang tersedia, rancangan teknis, pembaruan antarmuka (UI/UX) dan animasi, serta perubahan yang dilakukan dari spesifikasi awal pada [`PROMPT_SeduhLog.md`](./PROMPT_SeduhLog.md). Uraian berfokus pada implementasi proyek saat ini.

---

## 1. Deskripsi Aplikasi

SeduhLog adalah aplikasi jurnal seduh kopi untuk membantu pengguna mencatat, mengelola, dan meninjau aktivitas menyeduh kopi. Pengguna masuk memakai ID dan password; setiap akun pengguna memiliki koleksi Biji Kopi dan jurnalnya sendiri. Admin tidak memiliki koleksi atau jurnal pribadi dan diarahkan ke panel pemantauan untuk melihat akun serta data aplikasi. Seduhan dapat disimpan pribadi atau dibagikan secara publik kepada pengguna yang login. Admin dapat memantau semua koleksi dan seduhan, serta mengelola visibilitas, mengedit, atau mengarsipkan seduhan publik. Aplikasi juga menyediakan timer interaktif dengan panduan langkah penyeduhan visual dan kalkulator rasio kopi terhadap air untuk pengguna.

SeduhLog dibuat sebagai **Progressive Web App (PWA)** dengan antarmuka berbahasa Indonesia dan rancangan mobile-first. Aplikasi dapat dibuka melalui browser dan dipasang ke layar utama perangkat yang mendukung PWA. Data disimpan melalui REST API buatan sendiri ke basis data PostgreSQL yang di-host di Supabase.

### Tujuan

- Menyediakan jurnal digital untuk mengarsipkan resep dan hasil seduhan kopi secara mendalam.
- Memisahkan data jurnal per akun serta menyediakan peran pengguna dan admin.
- Memungkinkan pengguna berbagi seduhan secara publik tanpa membuka jurnal pribadi lainnya.
- Membantu pengguna mengelola koleksi Biji Kopi beserta asal, proses, tingkat sangrai, dan catatan rasa.
- Membantu proses penyeduhan dengan preset metode, kalkulator rasio otomatis, serta timer interaktif bersertakan ilustrasi animasi dinamis.
- Menampilkan visualisasi statistik sederhana agar pengguna dapat meninjau kebiasaan dan hasil seduhannya.
- Memenuhi kebutuhan proyek TA praktikum: PWA, API buatan sendiri, navigasi bawah, halaman daftar dan detail, profil, serta deployment daring.

---

## 2. Fitur Aplikasi

### Splash Screen dan Onboarding Interaktif

Saat aplikasi dibuka pertama kali, splash screen menampilkan tiga tahap orientasi SeduhLog yang dirancang dengan sistem desain editorial modern:
- **Tema & Palet Editorial**: Memadukan warna *Forest Green* (`#183b32` / `#101b18`), *Warm Cream* (`#f4f0e7`), dan aksen *Terracotta* (`#d85e3c`) yang selaras antara mode terang (*light mode*) dan mode gelap (*dark mode*).
- **Liquid Glass**: Latar ambient, header, badge, dan tombol memakai transparansi, blur, saturasi, highlight, serta bayangan inset agar serasi dengan material kaca pada navigasi dan komponen aplikasi. Tombol utama onboarding dan simpan juga mendapat lapisan shader WebGL dengan kilau refraktif ringan yang mengikuti pointer; shader memakai tekstur gradasi palet lokal, sedangkan blur CSS tetap menampilkan latar UI sebenarnya. Jika WebGL tidak tersedia, gaya CSS tetap menjadi fallback.
- **Artwork Vektor Cangkir Keramik**: Menggunakan ilustrasi vektor cangkir keramik artisanal dengan cawan bertingkat, bayangan melayang, pendaran cincin (*halo*), uap mengepul (*steam waves*), serta lapisan krema kopi di permukaan cangkir.
- **Tahap Edukasi & Badge Editorial**:
  - `01 • ASAL & BIJI` — Pengenalan karakter biji kopi, asal tanam, dan profil sangrai.
  - `02 • SENI SEDUHAN` — Presisi peracikan dengan rasio otomatis dan timer langkah.
  - `03 • JURNAL RASA` — Dokumentasi cupping notes, aroma, keasaman, dan rating personal.
- **Kontrol Navigasi Responsif**: Pengguna dapat berpindah slide dengan mengetuk cangkir, mengklik titik indikator tahap, menggunakan gestur usap layar (*touch swipe gesture*) di ponsel pintar, atau menggunakan tombol panah keyboard (`ArrowLeft` / `ArrowRight` / `Escape`).
- **Animasi Biji Kopi Jatuh (*Grinder Cascade Transition*)**:
  Ketika pengguna menekan tombol **"Mulai Menyeduh"** atau **"Lewati"**, transisi keluar mengaktifkan efek hujan 21 biji kopi vektor realistis (dengan lekuk garis *S-curve* dan variasi derajat sangrai) yang jatuh meluncur dari atas ke bawah layar dengan kurva percepatan gravitasi (`cubic-bezier`). Saat biji kopi melintas di tengah layar, splash screen memudar halus menampilkan antarmuka beranda utama di baliknya, menciptakan sensasi nyata seperti biji kopi yang diguyur ke dalam mesin penggiling (*coffee grinder*) sebelum penyeduhan dimulai. Seluruh animasi mematuhi preferensi aksesibilitas `prefers-reduced-motion`.

### Beranda (Dashboard)

Beranda menampilkan ringkasan aktivitas jurnal, meliputi:
- Metrik kartu ringkasan: jumlah seduhan aktif, rata-rata rating kepuasan, metode seduh terpopuler, dan Biji Kopi terfavorit.
- Grafik visual bar mingguan aktivitas seduh (*Weekly Brew Chart*).
- Akses cepat daftar seduhan terbaru beserta penilaian rasa.
- Keadaan kosong ramah pengguna (*empty state*) yang mengarahkan pengguna untuk membuat catatan seduhan pertama jika data masih kosong.

### Jurnal Seduhan

Pengguna dapat melihat, mencari, memfilter berdasarkan metode seduh, mengurutkan berdasarkan tanggal atau rating, dan membuka detail lengkap catatan seduhan. Parameter seduhan mencakup:
- Biji Kopi yang digunakan (terhubung ke modul koleksi biji).
- Metode seduh, dosis bubuk kopi (gram), jumlah air (ml), suhu seduh (°C), ukuran gilingan (*grind size*), waktu ekstraksi, dan nilai TDS.
- Rasio air terhadap kopi yang dihitung otomatis oleh sistem.
- Catatan cupping notes radar (aroma, keasaman, body, sweetness, aftertaste).
- Tag rasa (*flavor tags*), catatan seduh, tanggal seduh, penanda bintang favorit, dan visibilitas pribadi/publik.
- Pengelolaan penuh: tambah, ubah, arsipkan, pulihkan dari arsip, dan hapus permanen.
- Seduhan publik ditampilkan pada halaman komunitas untuk pengguna yang sudah login; seduhan pribadi hanya dapat dilihat pemilik dan admin.

### Koleksi Biji Kopi

Modul katalog biji kopi memuat informasi komprehensif:
- Nama biji, daerah asal / wilayah tanam (*origin*), nama roaster, varietas tanaman, ketinggian tanam (mdpl), metode pascapanen (*process*), tingkat sangrai (*roast level*), dan tanggal sangrai (*roast date*).
- Catatan deskripsi rasa (*flavor profile*) dan foto biji. Pengguna dapat memilih foto JPG, PNG, atau WebP dari perangkat (maksimal 8 MB), memasukkan URL HTTP/HTTPS, atau memilih gambar preset.
- Foto unggahan diperkecil di browser hingga lebar/tinggi maksimal 1.280 piksel dan ukuran hasil maksimal sekitar 600 KB, lalu disimpan sebagai data URL pada kolom `image_url` bersama profil biji kopi.
- Riwayat statistik pemakaian biji pada jurnal seduhan terkait.
- Manajemen arsip terpadu (*cascading archive*): mengarsipkan profil biji kopi akan mengarsipkan seluruh seduhan aktif terkait, baik publik maupun pribadi. Mengarsipkan seduhan saja tidak mengarsipkan bijinya.

### Timer Seduh, Kalkulator, dan Ilustrasi Animasi Metode Seduh (`BrewScene`)

Halaman timer menyediakan kalkulator rasio interaktif serta panduan timer langkah penyeduhan yang dilengkapi ilustrasi animasi vektor SVG dinamis untuk 7 metode seduh utama:
1. **V60 Pour Over**:
   - Menampilkan teko *gooseneck kettle* berpelat dasar ganda (*double-rim base*) dengan tutup berundak dan *knob* terracotta yang melayang tinggi di kiri atas.
   - Moncong angsa *S-arch* panjang menjangkau tepat di atas corong V60 kaca, mengalirkan kucuran air ganda (*dual stream*) ke lapisan bubuk kopi mekar (*blooming bed*).
   - Bubuk kopi tersusun atas dua lapisan presisi: lapisan bawah bubuk gelap sangrai pekat dan lapisan atas busa oranye mekar berdenyut dengan 5 gelembung krema (*bloom bubbles*).
   - Bertengger di atas *range server* kaca berlekuk *hourglass* dengan 3 garis indikator takaran horizontal dan genangan kopi hasil seduhan, beralaskan garis meja dan bayangan oval, serta liukan uap panas (*steam wisps*).
2. **French Press**:
   - Bejana kaca borosilikat transparan dengan rangka pelindung dan cincin baja, bubuk kopi di dasar, serta *plunger* beranimasi menekan ke bawah perlahan (*plunge down*).
3. **AeroPress**:
   - Tabung ekstraksi akrilik mandiri dengan nomor takaran dosis 1–4, paking karet hitam, dan animasi penekanan piston ke dalam cangkir keramik di bawahnya.
4. **Espresso**:
   - Mesin espresso mini dengan jarum manometer analog 9-bar yang bergetar (*needle flutter*), lampu indikator ekstraksi berkedip, aliran kucuran ganda (*dual spouts*), dan cangkir demitasse dengan krema keemasan.
5. **Tubruk**:
   - Cangkir enamel blirik klasik khas Nusantara dengan sendok logam beranimasi mengaduk melingkar (*stirring*), serta buih kopi tubruk tradisional.
6. **Moka Pot**:
   - Teko moka oktagonal aluminium khas Bialetti dengan katup uap kuningan, animasi pendaran panas kompor (*heat glow*) di bawah boiler, dan kepulan uap di moncong atas.
7. **Cold Brew**:
   - Toples kaca bergaris ukur *graduated scale*, tetesan embun kondensasi dingin, tetesan lambat (*slow drip*), serta bongkahan es batu bersegi yang berayun mengapung (*floating ice*).

Kalkulator rasio dan timer berjalan sepenuhnya di sisi klien (*client-side*), sehingga dapat berfungsi lancar meskipun koneksi jaringan terputus (*offline*).

### Profil, Pengaturan, dan Arsip Data

- **Profil Pengembang**: Informasi pembuat aplikasi, program studi, universitas, identitas NIM, dan tautan repositori GitHub.
- **Login dan akun**: Autentikasi ID/password dengan peran `user` dan `admin`. Pengguna dapat mendaftar dengan ID unik; endpoint pendaftaran selalu membuat peran `user`, sedangkan akun admin disediakan melalui seed. Password di-hash dengan scrypt; sesi bertoken acak disimpan sebagai hash dan berlaku 30 hari.
- **Ganti password**: Pemilik akun mengonfirmasi password saat ini sebelum menetapkan password baru minimal 8 karakter. Sistem menyimpan hash scrypt baru dan mencabut sesi perangkat lain, sambil mempertahankan sesi yang sedang digunakan.
- **Komunitas**: Halaman `/community` menampilkan hanya seduhan yang pemiliknya tandai publik kepada pengguna yang login.
- **Panel admin**: Halaman `/admin` menampilkan ringkasan pengguna, koleksi biji kopi, dan seduhan lintas akun. Admin tidak memakai endpoint koleksi, jurnal, statistik, atau arsip pribadi; admin dapat mengatur visibilitas seduhan, mengedit, atau mengarsipkan seduhan publik.
- **Arsip**: Tempat mengelola data milik akun aktif yang dinonaktifkan sementara. Mengarsipkan Biji Kopi turut mengarsipkan seluruh seduhan aktif terkait, publik maupun pribadi. Mengarsipkan sebuah seduhan tidak mengarsipkan Biji Kopi. Pemulihan Biji Kopi memulihkan hanya seduhan yang ikut terarsip bersamanya; seduhan yang telah diarsipkan mandiri tetap berada di Arsip.
- **Pengaturan Aplikasi**: Pilihan tema antarmuka (*light mode* / *dark mode* / mengikuti sistem), status konektivitas internet (online/offline), panduan instalasi PWA, serta manajemen pembersihan cache.

---

## 3. Navigasi dan Halaman

Aplikasi menggunakan bilah navigasi bawah (*bottom navigation bar*) dengan 5 tab utama:

| Tab | Rute | Fungsi |
|---|---|---|
| Beranda | `/` | Statistik, grafik mingguan, dan ringkasan jurnal terbaru |
| Seduhan | `/brews` | Daftar, pencarian, filter, dan manajemen seduhan |
| Biji Kopi | `/beans` | Koleksi, pencarian, filter proses/sangrai, dan data biji |
| Timer | `/timer` | Kalkulator rasio, preset metode, timer, dan animasi `BrewScene` |
| Komunitas | `/community` | Melihat seduhan publik dari pengguna yang login |
| Profil | `/profile` | Profil akun dan pengembang, akses Panel Admin (`/admin`), Arsip (`/archive`), Info (`/about`), dan Pengaturan (`/settings`) |

---

## 4. Arsitektur dan Teknologi

SeduhLog dibangun dengan arsitektur modern berbasis *Single Page Application* (SPA) dan *Progressive Web App* (PWA):

1. **Frontend**: Berbasis React 18, Vite, dan React Router DOM, didukung TanStack Query untuk *server-state caching* dan sinkronisasi data yang efisien.
2. **Backend**: RESTful API berbasis Node.js dan Express, dengan validasi skema ketat menggunakan Zod.
3. **Basis Data Persisten**: PostgreSQL terkelola yang di-host di platform Supabase, diakses melalui koneksi pooling driver `pg` native dengan parameterized query untuk pencegahan injeksi SQL.

| Lapisan | Komponen & Pustaka |
|---|---|
| Frontend Framework | React 18, Vite, React Router DOM (v6), TanStack Query |
| Desain & Styling | CSS Custom Properties, Tailwind CSS Utilities, Lucide React Icons |
| Efek visual | Material liquid glass berbasis CSS dengan blur, saturasi, highlight, inset, dan filter SVG |
| Tipografi | Inter Variable (sans-serif) & Fraunces Variable (serif editorial) |
| Kemampuan PWA | `vite-plugin-pwa`, Workbox Service Worker, Web App Manifest |
| Backend Runtime | Node.js, Express.js, Zod Schema Validation, CORS |
| Basis Data | Supabase PostgreSQL, driver `pg` |
| Unit Testing | Vitest (frontend & backend), Supertest (API HTTP testing) |
| Hosting & Deployment | Vercel (Frontend & Backend Serverless), Supabase (Database) |

---

## 5. Rancangan Data

Basis data relasional menggunakan UUID dan terdiri dari tabel akun, sesi, serta data jurnal:

- **`users`**: Menyimpan ID login, hash password, dan peran akun (`user` atau `admin`).
- **`sessions`**: Menyimpan hash token sesi, pemilik sesi, dan waktu kedaluwarsa.
- **`beans`**: Menyimpan master data profil biji kopi (termasuk `user_id` sebagai pemilik).
- **`brews`**: Menyimpan catatan seduhan (termasuk `user_id`, `is_public`, `archived_at`, dan `archived_with_bean`).

Relasi `brews.bean_id` merujuk ke `beans.id` dengan aturan *foreign key*. API membatasi akses data berdasarkan `user_id`; admin memiliki endpoint terpisah untuk pemantauan lintas akun. `is_public` menentukan apakah seduhan boleh muncul di komunitas. Saat Biji Kopi diarsipkan, transaksi mengarsipkan Biji Kopi dan setiap seduhan aktif terkait tanpa membedakan status publik/pribadi, lalu menandainya melalui `archived_with_bean`. Pemulihan Biji Kopi mengembalikan seduhan yang ditandai itu saja. Seduhan yang sudah diarsipkan mandiri memiliki `archived_with_bean = false` dan tidak ikut dipulihkan.

---

## 6. Daftar Endpoint REST API

Seluruh endpoint API disajikan melalui rute berawalan `/api`:

| Method | Endpoint | Deskripsi Fungsi |
|---|---|---|
| `GET` | `/api/health` | Pemeriksaan status dan koneksi basis data server |
| `GET` | `/api/methods` | Mengambil data preset dan rasio metode seduh |
| `POST` | `/api/auth/login` | Login memakai ID dan password; endpoint dibatasi laju percobaan |
| `POST` | `/api/auth/register` | Membuat akun pengguna dan sesi; akun baru tidak dapat memilih peran admin |
| `GET` | `/api/auth/me` | Mengambil identitas akun sesi aktif |
| `POST` | `/api/auth/logout` | Mengakhiri sesi aktif |
| `PATCH` | `/api/auth/password` | Mengganti password setelah memverifikasi password saat ini; mencabut sesi lain |
| `GET` | `/api/beans` | Mengambil daftar biji kopi aktif (pencarian, filter, pagination) |
| `POST` | `/api/beans` | Menambahkan data biji kopi baru (validasi Zod) |
| `GET` | `/api/beans/:id` | Mengambil detail profil biji kopi beserta riwayat seduh |
| `PUT` | `/api/beans/:id` | Memperbarui data profil biji kopi |
| `DELETE` | `/api/beans/:id` | Mengarsipkan Biji Kopi dan seluruh seduhan aktif terkait (publik maupun pribadi) |
| `GET` | `/api/brews` | Mengambil daftar seduhan aktif (filter metode, pencarian, rating) |
| `POST` | `/api/brews` | Menyimpan catatan seduhan baru |
| `GET` | `/api/brews/:id` | Mengambil detail parameter dan catatan seduhan |
| `PUT` | `/api/brews/:id` | Memperbarui catatan seduhan |
| `PATCH` | `/api/brews/:id/favorite`| Menandai / mencabut status bintang favorit seduhan |
| `DELETE` | `/api/brews/:id` | Mengarsipkan satu seduhan tanpa mengarsipkan Biji Kopinya |
| `GET` | `/api/community/brews` | Mengambil seduhan publik untuk pengguna yang login |
| `GET` | `/api/admin/overview` | Ringkasan pemantauan lintas akun (admin saja) |
| `GET` | `/api/admin/data?type=beans\|brews` | Daftar seluruh data biji/seduhan lintas akun (admin saja) |
| `PATCH` | `/api/admin/brews/:id/visibility` | Mengatur visibilitas seduhan (admin saja) |
| `PUT` | `/api/admin/brews/:id` | Mengubah seduhan publik (admin saja) |
| `DELETE` | `/api/admin/brews/:id` | Mengarsipkan seduhan publik (admin saja) |
| `GET` | `/api/archive/beans` | Mengambil daftar biji kopi yang diarsipkan |
| `PATCH` | `/api/archive/beans/:id/restore` | Memulihkan biji kopi dari arsip |
| `DELETE` | `/api/archive/beans/:id` | Menghapus permanen biji kopi beserta seduhan terkait |
| `GET` | `/api/archive/brews` | Mengambil daftar seduhan yang diarsipkan |
| `PATCH` | `/api/archive/brews/:id/restore` | Memulihkan catatan seduhan dari arsip |
| `DELETE` | `/api/archive/brews/:id` | Menghapus permanen catatan seduhan |
| `GET` | `/api/stats` | Mengambil kalkulasi statistik agregat jurnal seduh |

Selain `GET /api/health`, `GET /api/methods`, dan `POST /api/auth/login`, endpoint API memerlukan sesi aktif. Endpoint admin mewajibkan peran `admin`; endpoint koleksi, jurnal, arsip, dan statistik pribadi mewajibkan peran `user`.

---

## 7. Perubahan dan Penyesuaian dari Spesifikasi Awal

| Aspek | Spesifikasi Awal | Implementasi Saat Ini |
|---|---|---|
| Basis Data | MongoDB Atlas & Mongoose | Supabase PostgreSQL & Driver `pg` murni |
| Relasi & ID | ObjectId MongoDB (BSON) | Tipe data `UUID` dengan batasan *Foreign Key* |
| Hosting Backend | Render | Vercel Serverless Function |
| Hosting Frontend | Vercel / Netlify | Vercel (Produksi PWA) |
| Dataset Contoh (Seed) | 6 Biji Kopi & 15 Seduhan | 17 Biji Kopi & 50 Seduhan contoh nyata |
| Perilaku Seeding | Menimpa (*overwrite*) seluruh tabel | Transaksional aman: dilewati jika basis data sudah berisi data |
| Autentikasi | Belum ada akun individual | Login ID/password, peran user/admin, sesi server-side, dan isolasi data per akun |
| Visibilitas Seduhan | Data jurnal tidak dibedakan | Seduhan pribadi atau publik dengan feed komunitas |
| Pemantauan Admin | Tidak tersedia | Ringkasan akun dan akses baca seluruh koleksi/seduhan, serta moderasi seduhan publik |
| Desain Antarmuka | UI generik standar | Sistem editorial kopi bertema *Forest Green*, *Cream*, dan *Terracotta* |
| Material Antarmuka | Komponen visual standar | Material liquid glass responsif pada splash screen, kartu, navigasi, tombol, dan kontrol formulir |
| Gambar Biji Kopi | Gambar preset / URL | Unggah JPG, PNG, dan WebP dari perangkat dengan kompresi di browser; URL dan gambar preset tetap tersedia |
| Splash Screen | Splash statis cokelat sederhana | Onboarding interaktif bertema liquid glass dengan animasi cangkir keramik & efek biji kopi jatuh (*grinder cascade*) |
| Ilustrasi Metode Seduh | Ikon dasar datar | Artwork vektor animasi interaktif 7 metode seduh (`BrewScene`), termasuk teko *gooseneck* presisi tinggi pada V60 |
| Manajemen Data Nonaktif | Hapus langsung (*hard delete*) | Sistem Arsip lembut (*soft archive*) dengan pemulihan selektif |

---

## 8. PWA, Responsivitas, dan Aksesibilitas

- **PWA & Offline Capability**: Dilengkapi Web App Manifest (`manifest.webmanifest`) dengan ikon resolusi tinggi (192px & 512px bertipe *maskable* dan *any*). Service worker Workbox melakukan *precaching* aset statis sehingga aplikasi tetap dapat dibuka dan fungsi offline (seperti timer & kalkulator) tetap dapat digunakan tanpa internet. Banner update global muncul ketika versi baru tersedia, termasuk pada layar login; pengguna mengetuknya untuk menerapkan pembaruan.
- **Responsivitas Layar**: Menggunakan tata letak adaptif CSS Grid dan Flexbox. Tampilan dioptimalkan khusus untuk layar ponsel dengan area aman (*safe-area-inset*), serta menyesuaikan lebar kontainer hingga layar tablet dan desktop.
- **Liquid Glass**: Transparansi, blur latar, saturasi, tepian reflektif, dan highlight inset diterapkan pada komponen yang sesuai. Sistem menyediakan nilai terpisah untuk tema terang/gelap serta perlakuan tombol dan field yang mempertahankan keterbacaan.
- **Aksesibilitas (a11y)**: Memenuhi standar WCAG dengan rasio kontras warna yang nyaman dibaca, penanda semantik ARIA (`role="dialog"`, `aria-label`, `aria-live="polite"`), penjebak fokus keyboard (*focus trapping*), serta kepatuhan pada aturan sistem `prefers-reduced-motion: reduce`.

---

## 9. Pengujian dan Validasi

Pengujian sistem yang telah dieksekusi secara berkala selama pengembangan meliputi:
- **Pengujian Unit Backend**: Memvalidasi seluruh endpoint REST API, alur otorisasi data, mekanisme kaskade arsip dan pemulihan selektif, serta penolakan skema input tidak valid via Vitest dan Supertest.
- **Pengujian Akun dan Moderasi**: Memastikan data pengguna terisolasi, admin dapat memantau data lintas akun, komunitas hanya menampilkan seduhan publik, serta admin dapat mengatur visibilitas dan memoderasi seduhan publik.
- **Pengujian Foto Biji Kopi**: Memastikan API menyimpan dan mengembalikan foto data URL, menolak format gambar yang tidak didukung, serta validasi frontend menolak tipe file dan ukuran sumber yang melewati batas.
- **Pengujian Logika Frontend**: Memvalidasi algoritma kalkulator rasio air-kopi, durasi langkah timer, dan penanganan status favorit via Vitest.
- **Build Produksi**: Verifikasi kelulusan bundler Vite dan generasi service worker Workbox bebas galat (*error-free*).
- **Pengujian Fungsional PWA**: Memastikan persistensi data ke PostgreSQL Supabase, keandalan mode offline, serta transisi animasi splash screen dan brew scene yang mulus di berbagai perangkat.

---

## 10. Batasan Sistem yang Diketahui

1. **Pengelolaan Akun**: Registrasi mandiri hanya menyediakan peran `user`; belum tersedia UI untuk membuat akun admin. Akun admin disediakan melalui proses seed. Gunakan password kuat dan environment variable khusus sebelum menjalankan seed di produksi.
2. **Sinkronisasi Offline Tulis**: Operasi penulisan atau perubahan data ke basis data memerlukan sambungan internet aktif; belum tersedia antrean sinkronisasi lokal (*background sync queue*) saat perangkat offline.
3. **Ukuran Foto Biji Kopi**: Foto unggahan dikompres dan dibatasi sebelum disimpan sebagai data URL pada PostgreSQL. Penyimpanan foto tersebut memperbesar ukuran data profil dan respons API dibandingkan URL eksternal.
4. **Kuota Layanan Cloud Gratis**: Platform hosting gratis memiliki batas kuota bulanan serta potensi jeda respons awal (*cold start*) pada fungsi serverless.

---

## 11. Memperbarui dan Menjalankan Versi Terbaru

Untuk menjalankan versi terbaru secara lokal:

1. Tarik perubahan terbaru dari repository atau gunakan salinan project yang sudah diperbarui.
2. Pastikan Node.js 20+ tersedia, lalu jalankan `npm install`, `npm install --prefix server`, dan `npm install --prefix client`.
3. Siapkan `server/.env` dari `server/.env.example` dan isi `DATABASE_URL` dengan connection string PostgreSQL. Jangan membagikan atau meng-commit file `.env`.
4. Jalankan `npm run seed --prefix server` untuk menyiapkan akun demo dan data contoh. Proses seed membuat/memperbarui akun demo dan mengaitkan data lama tanpa pemilik ke akun `user`; data contoh hanya ditambahkan pada database kosong.
5. Jalankan backend dengan `npm run dev --prefix server` dan frontend dengan `npm run dev --prefix client`, kemudian buka alamat lokal Vite.
6. Untuk verifikasi, jalankan `npm test --prefix server`, `npm test --prefix client`, dan `npm run build --prefix client`.

Untuk memperbarui deployment, commit dan push source code ke repository yang terhubung ke Vercel, periksa environment variable backend (`DATABASE_URL`, `CLIENT_ORIGIN`, `NODE_ENV`) dan frontend (`VITE_API_BASE_URL`), lalu deploy ulang kedua project. Saat menjalankan seed di produksi, isi `SEED_ADMIN_PASSWORD` dan `SEED_USER_PASSWORD` dengan password berbeda yang kuat dan minimal 12 karakter. Jalankan seed terhadap database deployment hanya setelah memeriksa database/backup yang benar. Jangan gunakan kredensial demo lokal di produksi.

Akun lokal yang disediakan tercatat di [`AKUN_DEMO.txt`](./AKUN_DEMO.txt). File tersebut hanya untuk demo/pengembangan lokal.

---

## 12. Kesimpulan

Aplikasi **SeduhLog** berhasil diwujudkan sebagai Progressive Web App (PWA) jurnal seduh kopi yang andal, kaya fitur, dan estetis. Proyek ini memenuhi seluruh kriteria Tugas Akhir Praktikum dengan menerapkan REST API buatan sendiri, penyimpanan persisten PostgreSQL Supabase, navigasi bawah yang ergonomis, sistem arsip terpadu, serta keunggulan visual melalui sistem desain editorial, animasi transisi *grinder cascade*, dan visualisasi langkah penyeduhan *BrewScene* yang presisi.
