# SAGU — Tahap 2: Bank Soal Guru

## File yang ditambahkan
- `GURU/ujian/bank-soal.html` — halaman bank soal.
- `GURU/js/bank-soal.js` — formulir, daftar, filter, CRUD, dan pengaitan materi/TP.
- `GURU/css/ujian.css` — gaya responsif modul bank soal.

## File lama yang direvisi
- `assets/js/sidebar.js` — menambahkan menu Ujian & Bank Soal untuk guru.
- `assets/js/firebase-config.js` — bank soal tidak disaring menurut periode, sehingga dapat dipakai ulang pada tahun ajaran berikutnya.
- `firestore.rules` — izin khusus koleksi `sagu_bank_soal`.

## Skema dokumen `sagu_bank_soal`
`guruId`, `guru`, `kelas`, `mapel`, `tingkat`, `semester`, `materiId`, `babNama`, `subNama`, `tpId`, `tpKode`, `tujuan`, `tipe`, `pertanyaan`, `opsi`, `kunci`, `bobot`, `pembahasan`, `aktif`, `ta`, `sem`, `dibuat`, `diperbarui`.

## Hak akses
- Guru hanya dapat membaca dan mengelola soal miliknya sendiri, serta hanya untuk pasangan kelas/mapel yang ditugaskan.
- Admin dapat membaca seluruh bank soal melalui aturan Firestore, tetapi halaman pengelolaan ini saat ini khusus guru.
- Siswa dan orang tua tidak mendapat izin membaca koleksi `sagu_bank_soal`, sehingga kunci jawaban tidak dikirim melalui halaman ini.
- Ujian online harus dibuat pada tahap berikutnya dengan salinan soal yang aman dan aturan akses terpisah; jangan menampilkan kunci jawaban pada dokumen ujian siswa.

## Langkah pemasangan
1. Cadangkan proyek dan ekstrak ZIP ini di atas salinan proyek tahap 1.
2. Periksa `firestore.rules` hasil revisi. Jika proyek Firebase Anda memakai aturan gabungan dengan aplikasi lain, gabungkan blok `sagu_bank_soal` ke aturan yang sedang aktif tanpa menghapus aturan aplikasi lain.
3. Publikasikan Rules melalui Firebase Console > Firestore Database > Rules.
4. Deploy halaman ke hosting.
5. Login sebagai guru yang sudah memiliki penugasan kelas/mapel. Buka menu **Ujian & Bank Soal > Bank Soal**.
6. Buat satu soal percobaan, ubah, lalu hapus untuk memastikan CRUD berjalan.

## Catatan validasi
Pemeriksaan sintaks JavaScript dilakukan dengan Node.js. Pengujian langsung Firebase membutuhkan sesi autentikasi dan Firestore Rules pada proyek Firebase; hasilnya tidak dapat disimpulkan hanya dari pemeriksaan lokal.
