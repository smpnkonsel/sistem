# Laporan Tahap 2 — SiswaUmum

## Hasil

Aturan validasi dan penyimpanan data siswa dipusatkan pada `assets/js/siswa-umum.js` melalui objek global `SiswaUmum`. Tambah manual dan impor kini menggunakan alur `muatIndeks()` → `terapkan()` → `simpan()` yang sama.

### Perubahan fungsi

- Normalisasi NIS, nama, kelas, L/P, agama, No KK, dan HP dipindahkan ke `SiswaUmum`.
- NIS divalidasi 4–20 digit; nama minimal 2 karakter; kelas dan L/P wajib; agama divalidasi bila diisi; No KK wajib 16 digit; HP divalidasi bila diisi.
- No KK yang terbaca sebagai notasi ilmiah `E+` ditolak dengan pesan agar kolom Excel diatur sebagai Teks.
- Kelas mengikuti ejaan kelas yang sudah dipakai siswa lain.
- `muatIndeks()` membaca `sagu_siswa` satu kali untuk membangun `petaNis` dan `petaKelas`.
- `terapkan()` membedakan data baru, berubah, tetap, dan galat; hanya field yang berubah yang ditulis. Perpindahan kelas menambah `riwayatKelas` dengan `kelasId`, tahun ajaran, semester, dan tanggal.
- `simpan()` menggunakan batch 150 siswa, menyelaraskan indeks KK dalam batch yang sama, merambatkan perubahan nama/kelas, menyinkronkan kelas baru dan akses saat kelas berubah, serta membuang cache siswa/kelas terkait.
- `hapus()` memeriksa `Sinkron.dipakai`, lalu menghapus dokumen siswa dan entri indeks KK dalam satu batch.
- Impor melewati NIS ganda dalam satu berkas dan melaporkan nomor barisnya.
- Form Data Siswa menggunakan `SiswaUmum` untuk tambah/ubah/hapus. NIS pada formulir ubah menjadi readonly karena NIS merupakan ID dokumen.
- Kolom No KK pada form manual ditetapkan wajib agar sama dengan aturan impor.

## Berkas berubah / ditambahkan

| Status | Path | Keterangan |
|---|---|---|
| Baru | `assets/js/siswa-umum.js` | Pusat aturan validasi, pencocokan, simpan, hapus, indeks KK, dan cache siswa. |
| Diubah | `ADMIN/js/import-siswa.js` | Menggunakan `SiswaUmum`; duplikat NIS dilaporkan sebagai baris dilewati. |
| Diubah | `assets/js/helper.js` | Jalur CRUD `Page()` untuk `col: 'siswa'` dialihkan ke `SiswaUmum`; `VALID.siswa` dan jalur CRUD siswa langsung dihapus; NIS readonly saat edit. |
| Diubah | `ADMIN/js/data-master.js` | No KK tidak lagi ditandai opsional pada form Data Siswa. |
| Diubah | `ADMIN/data-master/siswa.html` | Memuat `siswa-umum.js` setelah `import-umum.js` dan sebelum `data-master.js` / `import-siswa.js`. |
| Baru | `uji/siswa-umum.js` | Uji normalisasi, validasi, indeks satu baca, tambah/tetap/ubah, riwayat, batch, rambat, dan hapus. |
| Diubah | `uji/package.json` | Menambahkan uji `siswa-umum.js` ke `test` dan `test:cepat`. |

Tidak ada berkas lain yang diubah pada tahap ini. Berkas Tahap 1 tetap dipertahankan.

## Pengujian

- `node --check` untuk seluruh 81 berkas JavaScript: lulus.
- `node uji/guru-umum.js`: lulus.
- `node uji/siswa-umum.js`: lulus.
- Pemeriksaan 1.172 referensi `<script src>` lokal pada HTML: tidak ada yang hilang.
- `npm run test:cepat` tidak dijalankan karena folder `uji/node_modules` tidak tersedia.
- Pengujian browser nyata dan Firebase aktif/emulator belum dilakukan; perlu diuji setelah ZIP dipasang pada lingkungan aplikasi.

## Catatan

Tahap ini tidak mengubah struktur koleksi, ID dokumen siswa (NIS), aturan Firestore, maupun fitur lain di luar jalur Data Siswa. Tahap 3 dan seterusnya belum dikerjakan.
