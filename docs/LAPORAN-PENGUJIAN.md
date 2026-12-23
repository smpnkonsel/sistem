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
