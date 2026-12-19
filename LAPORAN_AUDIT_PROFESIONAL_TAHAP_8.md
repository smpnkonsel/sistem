# LAPORAN AUDIT PROFESIONAL SAGU / ADM GURU — TAHAP 8

Tanggal pemeriksaan: 17 Desember 2026  
Sumber: `SAGU-pengembangan-tahap-8.zip` yang diunggah pada percakapan ini.  
Metode: inventaris arsip, pemeriksaan statis seluruh JavaScript, pemeriksaan referensi lokal HTML, penelusuran alur nilai online, pemeriksaan struktur Firebase/Firestore Rules, serta evaluasi ketersediaan test harness.

## 1. Ringkasan eksekutif

Arsip berisi 221 file: 99 HTML, 72 JavaScript, 26 CSS, dan 2 JSON (serta dokumen panduan, rules, dan skrip pengujian). Pemeriksaan sintaks Node.js pada 72 file JavaScript berhasil. Pemeriksaan referensi `src`/`href` lokal pada 99 halaman menemukan tiga referensi bermasalah sebelum perbaikan? **Dua halaman nilai online dan satu halaman rapor orang tua** menggunakan referensi file yang salah/tidak sesuai kontrak modul. Setelah perbaikan, pemeriksaan ulang menemukan 0 referensi lokal yang hilang.

Pemeriksaan ini belum dapat disebut audit produksi 100%: test suite berbasis jsdom tidak dapat dijalankan karena dependensi `jsdom` belum tersedia dan pemasangan npm mengalami timeout; Firebase CLI/Emulator tidak tersedia sehingga Rules belum dapat diuji terhadap emulator. Tidak ada koneksi ke proyek Firebase produksi, tidak ada data produksi yang dibaca/diubah, dan tidak ada Rules yang dipublikasikan.

## 2. Temuan sebelum perbaikan

### TINGGI — API jembatan nilai online tidak cocok dengan halaman hasil

- File: `GURU/tugas/hasil-tugas.html`
- Bagian: pemuatan `nilai-online.js`
- Masalah: halaman memuat `assets/js/nilai-online.js`, yaitu versi lama yang hanya menyediakan `simpan`; halaman `tugas-online.js` memerlukan API `opsi`, `bolehPakai`, `pasang`, dan `simpan`.
- Penyebab: halaman hasil masih menunjuk ke berkas bridge lama, sedangkan implementasi lengkap berada di `GURU/js/nilai-online.js`.
- Dampak: pemanggilan `SAGUNilaiOnline.opsi(...)` dapat menghasilkan `TypeError: SAGUNilaiOnline.opsi is not a function`; panel pemetaan nilai online juga tidak mempunyai kontrak fungsi yang diperlukan.
- Perbaikan: referensi halaman diarahkan ke `../js/nilai-online.js`, tanpa membuat bridge baru.
- Status: DIPERBAIKI; referensi dan API diperiksa secara statis.

### TINGGI — API jembatan nilai ujian online tidak cocok dengan halaman hasil

- File: `GURU/ujian/hasil-ujian.html`
- Bagian: pemuatan `nilai-online.js`
- Masalah/penyebab: sama dengan temuan di halaman hasil tugas; halaman memuat bridge lama yang tidak menyediakan `opsi`, `bolehPakai`, dan `pasang`.
- Dampak: halaman hasil ujian dapat gagal saat membangun pilihan kolom nilai atau panel kirim nilai.
- Perbaikan: referensi diarahkan ke `../js/nilai-online.js` yang merupakan modul lengkap dan juga digunakan halaman buat tugas/ujian.
- Status: DIPERBAIKI; referensi dan API diperiksa secara statis.

### TINGGI — Modul Rapor Digital Orang Tua tidak ditemukan pada URL yang dipanggil

- File: `ORANGTUA/akademik/rapor.html`
- Bagian: pemuatan `rapor-digital.js`
- Masalah: halaman memanggil `../js/rapor-digital.js`, sedangkan modul bersama yang ada berada di `SISWA/js/rapor-digital.js`.
- Penyebab: jalur relatif mengarah ke `ORANGTUA/js/rapor-digital.js`, file tersebut tidak ada.
- Dampak: `SAGURaporDigital.orangtua()` tidak tersedia saat `Boot()` menjalankan halaman.
- Perbaikan: referensi diarahkan ke `../../SISWA/js/rapor-digital.js`; modul rapor tetap satu, tidak diduplikasi.
- Status: DIPERBAIKI; referensi lokal diperiksa.

## 3. Pemeriksaan tingkat proyek

| Area | Hasil | Catatan |
|---|---|---|
| Struktur arsip | Diperiksa | 221 file terinventarisasi |
| Sintaks JavaScript | Lulus statis | 72/72 lolos `node --check` |
| Referensi lokal HTML | Lulus setelah perbaikan | 99 halaman; 0 referensi lokal hilang |
| Kontrak bridge nilai online | Lulus statis setelah perbaikan | 4 halaman tugas/ujian memakai bridge canonical; API `opsi`, `simpanSemua`, `bolehPakai`, `pasang` tersedia |
| Integrasi Firebase | Ditinjau statis | Firebase compat; konfigurasi utama berada di `assets/js/firebase-config.js` |
| Cache dan DB | Ditinjau statis | Ada `Memo`, `DB.list/add/update/remove`, relasi `Rel`, dan kait invalidasi cache |
| Firestore Rules | Ditinjau statis, belum tervalidasi emulator | Tidak ada Firebase CLI/Emulator dalam lingkungan pemeriksaan |
| UI desktop/HP | Belum diuji browser nyata | Pemeriksaan statis tidak membuktikan responsivitas visual |
| Runtime dan alur end-to-end | Belum lulus/belum dijalankan | `jsdom` tidak tersedia; instalasi npm timeout |

## 4. Risiko keamanan yang perlu ditangani sebelum produksi

### KRITIS — Dokumen indeks KK dapat dibaca oleh semua pengguna yang sudah login

- File: `firestore.rules`, baris 49–52.
- Aturan saat ini: `allow get: if sok();` pada `/sagu_kk/{nokk}`.
- Penyebab: alur pendaftaran orang tua membaca dokumen KK dari browser, sehingga aturan mengizinkan setiap pengguna terautentikasi melakukan `get` terhadap dokumen KK mana pun jika mengetahui ID dokumennya.
- Dampak: isi dokumen indeks KK (termasuk pemetaan NIS/nama anak yang disimpan di dalamnya) berpotensi terbaca oleh akun login lain yang mengetahui nomor KK. `allow list: if false` mencegah daftar koleksi, tetapi tidak membatasi `get` per dokumen.
- Status: BELUM DIPERBAIKI. Mengubah aturan langsung menjadi admin-only akan memutus pendaftaran mandiri yang sekarang membaca indeks KK dari browser. Perlu desain ulang alur verifikasi yang tidak mengembalikan data indeks lengkap ke klien. Tidak dibuat aturan sementara yang melonggarkan akses.

## 5. Optimalisasi dan sinkronisasi — catatan lanjutan

- Pola pusat `DB` dan `Memo` sudah tersedia dan sebaiknya dipertahankan sebagai jalur standar.
- Ditemukan pembacaan Firestore langsung di beberapa modul yang tidak melalui `DB.list`, antara lain autentikasi, halaman siswa, halaman orang tua, rapor, tugas/ujian online, laporan/analitik admin, sinkronisasi master, dan pemeliharaan. Tidak semua pembacaan langsung merupakan bug; beberapa merupakan query khusus atau operasi migrasi. Masing-masing perlu diuji cache, scope, periode, dan hak akses sebelum dipindahkan.
- Modul `GURU/js/nilai-online.js` adalah bridge canonical yang menyediakan pemetaan ke `sagu_nilai`; `assets/js/nilai-online.js` merupakan implementasi lama. File lama dipertahankan agar tidak menghapus artefak proyek, tetapi halaman aktif hasil tugas/ujian sudah diarahkan ke implementasi canonical.
- Data penilaian akademik menggunakan koleksi `sagu_nilai` dan format kolom Formatif/LM-TG, Sumatif/UH, STS, SAS, dan Praktik. Pemetaan dari tugas/ujian online perlu diuji runtime dengan akun guru dan data nyata di emulator sebelum dinyatakan sepenuhnya sinkron.
- Pengaturan periode memanfaatkan `ta` dan `sem`; migrasi/penandaan data lama tetap berisiko bila riwayat periode dokumen tanpa tag tidak diketahui. Jangan jalankan penandaan massal tanpa backup dan pemeriksaan sampel data.

## 6. Hasil pengujian yang benar-benar dijalankan

1. Ekstraksi ZIP berhasil.
2. Inventarisasi: 221 file, termasuk 99 HTML, 72 JS, 26 CSS, 2 JSON.
3. `node --check` untuk semua 72 file JS: berhasil.
4. Pemeriksaan referensi lokal `src`/`href`: sebelum perbaikan ada 3 halaman yang perlu koreksi (dua referensi bridge nilai yang salah secara kontrak dan satu referensi rapor yang tidak ada); sesudah perbaikan: 0 referensi lokal hilang.
5. Pemeriksaan kontrak statis bridge: enam halaman yang relevan (buat/hasil tugas, buat/hasil ujian, rapor siswa, rapor orang tua) mengarah ke modul yang tersedia; API bridge canonical terdeteksi.
6. `npm install` pada folder `uji/` mengalami timeout; `jsdom` tidak tersedia. Karena itu `npm test` tidak dijalankan.
7. Firebase CLI/Emulator tidak tersedia. Firestore Rules belum diuji dengan emulator dan tidak dipublikasikan.

## 7. Daftar perbaikan dalam ZIP

- `GURU/tugas/hasil-tugas.html`: gunakan `GURU/js/nilai-online.js`.
- `GURU/ujian/hasil-ujian.html`: gunakan `GURU/js/nilai-online.js`.
- `ORANGTUA/akademik/rapor.html`: gunakan modul bersama `SISWA/js/rapor-digital.js`.
- `LAPORAN_AUDIT_PROFESIONAL_TAHAP_8.md`: laporan audit ini.

Tidak ada koleksi, ID dokumen, konfigurasi Firebase, data, atau Firestore Rules yang diubah.

## 8. Petunjuk pembaruan hosting

Unggah ulang tiga file HTML yang diperbaiki beserta laporan audit, atau unggah seluruh isi ZIP jika proses deployment hosting memang mengganti seluruh direktori proyek. Pastikan folder `SISWA/js/rapor-digital.js` tetap tersedia. Tidak perlu mengubah konfigurasi Firebase atau menerbitkan Firestore Rules untuk tiga perbaikan jalur file ini.

Sebelum rilis produksi, wajib: (1) jalankan `cd uji && npm install && npm test`; (2) jalankan pengujian `firestore.rules` dengan Firebase Emulator; (3) uji login admin/guru/siswa/orang tua; (4) uji pengiriman tugas dan ujian ke semua jenis kolom penilaian; (5) uji pergantian tahun/semester dan akses rapor periode lama; (6) selesaikan risiko akses dokumen KK.

## 9. Kesimpulan

ZIP ini adalah **versi perbaikan statis yang siap diuji**, bukan pernyataan bahwa aplikasi sudah 100% bebas kesalahan atau siap produksi. Tiga masalah integrasi file yang dapat dibuktikan telah diperbaiki. Risiko privasi pada akses indeks KK dan pengujian runtime/Firestore Emulator masih terbuka dan harus diselesaikan sebelum menyatakan aplikasi stabil serta aman untuk penggunaan sekolah.
