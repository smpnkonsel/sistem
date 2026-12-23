# SAKTI — Sistem Akademik Terpadu dan Informatif
Aplikasi administrasi SMP Negeri 20 Konawe Selatan untuk admin, guru, siswa, dan orang tua. Situs statis (HTML/CSS/JS, tanpa build) + Firebase Auth & Cloud Firestore.

## Struktur
```
index.html  login.html  login-siswa.html  orangtua.html  verifikasi.html     halaman publik
dashboard-{admin,guru,siswa,orangtua}.html                                   shell tiap peran (SPA: hanya #main yang diganti)
firestore.rules                                                              Security Rules (tempel di Firebase Console)
assets/
  css/  style.css (dasar) · ui-global.css (modal, toast, tombol sibuk, saklar; SATU-SATUNYA sumber) · tema.css · sidebar.css · ujian.css (guru+siswa) · login*.css
  js/   cache.js (Memo: satu-satunya mesin cache) · firebase-config.js (konfigurasi + lapisan DB + kait penulisan)
        auth.js · helper.js · util.js · rapor.js · tema.js · ui-global.js · sidebar.js (menu + router SPA) · dashboard.js · bantuan.js · login*.js
        siswa-data.js (pintu baca data siswa, cache bersama) · rapor-digital.js (siswa + orang tua) · nilai-online.js · pesan.js · ...
        soal/ storage.js · storageConfig.js · parser.js · parser-khusus.js · pratinjau.js   (modul ES bersama GURU & SISWA)
  image/  template/
ADMIN/ GURU/ SISWA/ ORANGTUA/   masing-masing: halaman tipis (*.html) + css/ + js/ bagian peran itu
docs/   PANDUAN.md · RIWAYAT-PERUBAHAN.md · INSTRUKSI_FIRESTORE.md · LAPORAN-AUDIT-SAKTI.md · OPERASIONAL.md
tools/  cek/semua.js (pemeriksa otomatis) · bangun.js (dist/ + cap versi + staging)
.github/workflows/  cek.yml · deploy.yml · staging.yml
```

## Aturan yang wajib diikuti
- **UI**: pakai `SAKTIUI` / `UI` (`confirm`, `alert`, `prompt`, `toast`, `buka`, `withButton`). Jangan membuat modal/toast baru dan jangan memakai `z-index` > 19000 (tangga lapisan ada di kepala `assets/css/ui-global.css`). Setiap halaman memuat `ui-global.css` setelah `style.css`.
- **Firestore**: baca lewat `DB.list` / `getDok` / `Memo.ambilTTL` / `SiswaData`; lihat `docs/INSTRUKSI_FIRESTORE.md`. Tanpa `onSnapshot`.
- **Nama teknis yang TIDAK BOLEH diubah**: awalan koleksi `sagu_` dan domain akun siswa `@siswa.sagu.id` (data & akun yang sudah ada bergantung padanya).
- Satu salinan per berkas: modul yang dipakai dua peran diletakkan di `assets/`.

## Pengembangan
`npm install`, lalu `npm run cek` sebelum commit (CI menjalankannya juga). Publikasi hanya lewat `npm run bangun` / workflow *deploy* (docs, tools, rules tidak ikut terbit). Lihat `docs/OPERASIONAL.md`.

## Pemasangan
1. Firebase Console → Firestore → Rules: gabungkan isi `firestore.rules` (blok SAKTI) dengan rules aplikasi lain di proyek yang sama, lalu publikasikan.
2. Buka Dashboard Admin sekali (sinkron hak akses) → Pengaturan → Pemeliharaan → "Sinkronkan kelas & hak akses".
3. Admin → Pengaturan → Profil Sekolah dan Pengaturan Aplikasi.
4. Di Google Cloud Console batasi **HTTP referrer** untuk API key Firebase dan key Google Drive (`assets/js/soal/storageConfig.js`).
