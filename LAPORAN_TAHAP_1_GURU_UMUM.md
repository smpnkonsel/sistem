# Laporan SAGU — Tahap 1: GuruUmum

## Sumber
ZIP dasar: `SAGU-UI-GLOBAL-TAHAP-11.zip`. Struktur proyek dipertahankan.

## Pemetaan peran berdasarkan isi kode
| Peran | Path |
|---|---|
| IMPOR-GURU | `ADMIN/js/import-guru.js` |
| IMPOR-SISWA | `ADMIN/js/import-siswa.js` |
| IMPOR-UMUM | `ADMIN/js/import-umum.js` |
| KK-INDEKS | `ADMIN/js/kk-indeks.js` |
| DATA-MASTER | `ADMIN/js/data-master.js` |
| PENGATURAN | `ADMIN/js/pengaturan.js` |
| HELPER | `assets/js/helper.js` |
| UTIL | `assets/js/util.js` |
| SINKRON | `ADMIN/js/sinkron.js` |
| CACHE | `assets/js/cache.js` |
| PROFIL-SISWA | `SISWA/profil/profil.html` |
| PROFIL-ORTU | `ORANGTUA/js/pengaturan.js` |
| RULES | `firestore.rules` |
| HTML | 98 halaman HTML berisi tag script; pemetaan halaman diperiksa dari isi tag script. |

Seluruh peran yang diminta ditemukan. Untuk HELPER, ketiga fungsi `Page(c)`, `ProfilSaya()`, dan `rambatSiswa` ditemukan di `assets/js/helper.js`. Untuk UTIL, kedua penanda `Q=id=>document.getElementById(id)` dan `bukaModal` ditemukan bersama di `assets/js/util.js`.

## Perubahan Tahap 1
1. Menambahkan `assets/js/guru-umum.js` sebagai satu sumber aturan normalisasi, validasi, ID, kredensial, indeks, pencocokan, penerapan perubahan, antrian, dan penyimpanan guru.
2. Mengganti logika duplikat di `ADMIN/js/import-guru.js` agar memakai `GuruUmum`, mendeteksi NIP ganda dalam satu file, menampilkan ringkasan NIP yang berubah, dan memasang toolbar melalui `ImpUmum.pasangBar`.
3. Mengubah tambah manual guru di `ADMIN/js/data-master.js` agar menggunakan aturan yang sama dengan impor. Perubahan ID/NIP meminta konfirmasi.
4. Mengubah pembuatan kredensial pada `AdmPengaturan.akunGuru()` agar memakai `GuruUmum.kredensial()` dan domain dari `GuruUmum.DOMAIN`.
5. Memasang `guru-umum.js` pada halaman Data Guru dan Akun Guru sebelum berkas yang memakainya.
6. Menambahkan uji kontrak `uji/guru-umum.js` dan memasukkannya ke skrip pengujian `uji/package.json`.

## Berkas berubah/ditambah
- `ADMIN/js/import-guru.js` — diubah
- `ADMIN/js/data-master.js` — diubah
- `ADMIN/js/pengaturan.js` — diubah
- `ADMIN/data-master/guru.html` — diubah
- `ADMIN/pengaturan/akun-guru.html` — diubah
- `assets/js/guru-umum.js` — baru
- `uji/guru-umum.js` — baru
- `uji/package.json` — diubah
- `LAPORAN_TAHAP_1_GURU_UMUM.md` — baru

## Pengujian
- `node uji/guru-umum.js`: LULUS (normalisasi, validasi NIP/HP, deteksi kerusakan Excel, ID dokumen, akun, pencocokan, data tetap, pemindahan NIP).
- `node --check` untuk seluruh berkas `.js`: LULUS.
- Pemeriksaan referensi `script src` lokal seluruh HTML: tidak ditemukan referensi yang hilang.
- Pengujian browser dan transaksi Firebase langsung: belum dilakukan.

## Batas tahap
Hanya Tahap 1 yang dikerjakan. Tahap 2–6 belum disentuh. `firestore.rules`, struktur koleksi, ID/email akun login, dan logika Aktifkan/Nonaktifkan akun tidak diubah.
