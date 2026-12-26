# Laporan Pengujian

## Audit sidebar + Hybrid SPA (21 Des 2026)

| Pengujian | Status | Keterangan |
|---|---|---|
| `npm run cek` (238 berkas) | LULUS | 0 kesalahan, 0 peringatan. Bagian 7 baru: setiap alamat menu ada berkasnya, tidak ganda, tidak ada halaman peran yang yatim. |
| `npm test` (18 tes, jsdom) | LULUS | Menu 4 peran, identitas, navigasi sebagian, Back/Forward, CSS tidak menumpuk, skrip tidak dimuat ganda, pembersih halaman, penjaga keluar, galat muat, navigasi menyalip, laci HP, pencarian menu, meta, periode. |
| `npm run bangun` + cek `dist/` | LULUS | 231 berkas, 0 kesalahan. |
| Login tiap peran, Firebase, Security Rules | BELUM DAPAT DIUJI | Tanpa Firebase dan akun nyata. |
| Tampilan desktop/HP di peramban sungguhan, console error | BELUM DAPAT DIUJI | jsdom bukan peramban: CSS, animasi, `:has()`, scroll tidak terverifikasi. |
| Ganti periode / mode arsip ke semua halaman | BELUM DAPAT DIUJI | Hanya lencana dan pemilih arsip yang diuji; data per halaman butuh Firebase. |
| Skenario rules (`npm run test:rules`), kompilasi rules | BELUM DAPAT DIUJI | Butuh Firebase Emulator. |

## Kalender Pendidikan (23 Des 2026)

| Pengujian | Status | Keterangan |
|---|---|---|
| `npm test` (33 tes) | LULUS | 19 tes router/sidebar + 14 tes kalender. Tes kalender dijalankan pada zona waktu perangkat America/Los_Angeles, Asia/Makassar, dan UTC. |
| Tanggal uji | LULUS | 23/12/2026 libur; 05/01/2027 efektif; Minggu; tanggal merah; libur tambahan; hari biasa; Sabtu 5 vs 6 hari; sesudah selesai belajar; rentang libur; jenis Ujian tetap efektif. Data libur di tes adalah fixture, bukan data resmi. |
| Skenario dashboard | LULUS | Jam jadwal 16-23/12/2026 tidak dihitung "jurnal belum diisi"; tanpa kalender jadwal tetap muncul (bug awal), dengan kalender tidak. |
| `npm run cek` + build `dist/` | LULUS | 0 kesalahan. |
| Tampilan halaman admin (Periode, Kalender, impor, daftar data libur) | BELUM DAPAT DIUJI | Butuh peramban + Firebase. Kodenya hanya diperiksa sintaksnya. |
| Impor Excel/CSV nyata (.xlsx) | BELUM DAPAT DIUJI | Parser tanggal diuji; pembacaan berkas .xlsx memakai pembaca impor yang sudah ada. |
| Rules Firestore | BELUM DAPAT DIUJI | Perubahan 4H (materi/TP tanpa kunci periode) belum dijalankan di emulator. |

## Kalender Pendidikan + materi/TP bebas semester (23 Des 2026)

| Pengujian | Status |
|---|---|
| `npm test`: 14 tes kalender (23/12/2026, 05/01/2027, Minggu, tanggal merah, libur tambahan, rentang, 5 vs 6 hari, WITA, parser impor, skenario dashboard) + 19 tes sidebar/router | LULUS (33 dari 33) |
| `npm run cek` | LULUS, 0 kesalahan |
| Data libur di tes | Fixture uji saja. Aplikasi tidak memuat tanggal libur bawaan. |
| Firebase nyata, rules di emulator, peramban sungguhan | BELUM DAPAT DIUJI |
