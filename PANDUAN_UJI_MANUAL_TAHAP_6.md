# Panduan Uji Manual SAGU — Tahap 6 (Cache dan Uji Menyeluruh)

## Persiapan aman

1. Jalankan pengujian pada proyek Firebase uji/staging, bukan data sekolah aktif.
2. Pastikan `firestore.rules` Tahap 5 sudah dipublikasikan pada proyek uji.
3. Siapkan akun admin, guru, siswa, dan orang tua uji dengan data yang dapat dipulihkan.
4. Unduh cadangan sebelum menguji migrasi NIS. Fitur migrasi menolak proses jika cadangan lokal lebih lama dari satu jam.
5. Catat jumlah dokumen dan identitas data uji sebelum memulai. Jangan menggunakan NIS asli untuk uji migrasi.

## Daftar uji

| Kode | Langkah | Hasil yang diharapkan |
|---|---|---|
| A | Tambahkan satu guru melalui **Data Guru → Tambah guru manual**. Tambahkan guru uji lain melalui impor Excel/CSV dengan kolom Nama, NIP, dan HP. Bandingkan dokumen hasil dengan data masukan. | Kedua jalur memakai `GuruUmum.terapkan()` dan `GuruUmum.simpan()`. Field hasilnya konsisten. Guru dengan NIP memakai ID dokumen dari NIP; guru tanpa NIP boleh memiliki ID acak. |
| A2 | Tambahkan siswa uji secara manual dan siswa uji lain melalui impor Excel/CSV. Bandingkan field NIS, nama, kelas, JK, agama, No. KK, dan HP. | Kedua jalur memakai `SiswaUmum.terapkan()` dan `SiswaUmum.simpan()`. Hasil normalisasi dan struktur dokumen sama. Indeks KK ikut disinkronkan. |
| B | Impor ulang berkas guru yang sama tanpa mengubah isinya. Ulangi untuk berkas siswa. | Tidak ada batch penulisan baru. Guru ditandai sudah sesuai; siswa menampilkan tidak ada penulisan. |
| C | Siapkan guru lama dengan ID dokumen acak, tanpa NIP, tetapi memiliki `uid`, `aktif`, email, dan username. Impor baris dengan nama yang sama serta NIP baru. | Dokumen lama dipindahkan ke ID NIP, bukan dibuat sebagai guru kedua. Field `uid`, `aktif`, email, dan username tetap utuh. `sagu_users/{uid}.guruDocId` berubah ke ID dokumen baru. |
| D | Siapkan guru dengan NIP lama, lalu impor berkas yang memuat nama sama dan NIP baru. | Kotak konfirmasi impor menampilkan perubahan NIP dengan format NIP lama → NIP baru. Jika dibatalkan, tidak ada penulisan. Jika disetujui, dokumen dipindahkan dan akun tetap terhubung. |
| E | Masuk sebagai guru uji. Ubah nama, NIP, dan HP di Profil Saya, lalu simpan. Muat ulang halaman Data Guru, Akun Guru, dan Data Kelas sebagai admin. | `sagu_users` dan dokumen `sagu_guru` milik guru terbarui. Penugasan dan nama wali kelas mengikuti nama baru setelah sinkronisasi admin. Email login dan UID tidak berubah. |
| F | Masuk sebagai siswa uji. Ubah nama dan HP di Profil Saya. Kemudian buka Dashboard/Data Siswa sebagai admin agar antrean profil diproses. | Data master `sagu_siswa` dan akun `sagu_users` siswa terbarui. Catatan presensi, nilai, catatan, pelanggaran, remedial, pengayaan, penugasan wali siswa, serta salinan anak pada akun orang tua ikut diperbarui sesuai aturan rambat. Snapshot kelas pada catatan lama tetap dipertahankan. |
| G | Masuk sebagai orang tua uji. Ubah nama/HP orang tua dan HP anak pada halaman Profil Saya. Muat ulang halaman profil dan periksa dari akun admin. | Nama/HP akun orang tua tersimpan pada `sagu_users`; HP anak tersimpan pada `sagu_siswa`; salinan anak pada akun orang tua tetap konsisten. Email login tidak berubah. |
| H | Masuk sebagai siswa uji dan ajukan koreksi kelas disertai alasan. Masuk sebagai admin, buka **Pengaturan → Permintaan Koreksi**, lalu setujui dengan catatan. | Status pemohon berubah menjadi disetujui. Kelas siswa diperbarui, riwayat kelas lama tercatat, indeks KK dan penugasan wali siswa/akun orang tua disinkronkan. Catatan akademik lama tetap menyimpan snapshot kelas saat dicatat. |
| I | Ajukan koreksi No. KK untuk siswa uji. Setujui sebagai admin. | No. KK pada data siswa berubah dan indeks `sagu_kk` disinkronkan: entri lama dilepas dan entri baru ditambahkan sesuai data siswa. |
| J | Unduh cadangan, lalu ajukan koreksi NIS. Setujui sebagai admin dalam waktu satu jam. Periksa presensi, nilai, catatan, pelanggaran, remedial, pengayaan, presensi siswa, penugasan wali siswa, akun siswa, akun orang tua, indeks KK, dan dokumen master. | Aplikasi menampilkan jumlah dokumen terdampak sebelum konfirmasi. Semua referensi NIS terkait berubah; dokumen master berpindah dari NIS lama ke NIS baru. Penugasan selain `wali_siswa` tidak diubah. |
| K | Ulangi persetujuan migrasi NIS yang sudah selesai, lalu coba migrasi lain tanpa cadangan atau dengan cadangan lebih dari satu jam. | Persetujuan yang sama dikenali sebagai sudah dipindahkan dan tidak membuat duplikasi. Migrasi tanpa cadangan terbaru ditolak sebelum penulisan. |
| L | Dengan akun siswa/orang tua/guru, coba ubah field terlarang seperti role, email, UID, aktif, guruDocId, NIS, atau anakNis pada dokumen akun. Ulangi pengujian akses dokumen milik pengguna lain. | Firestore Rules menolak perubahan yang tidak diizinkan. Pengguna hanya dapat mengubah field profil yang sesuai perannya. Admin dapat meninjau permintaan koreksi. |

## Pemeriksaan cache yang perlu diamati

- Buka Data Guru, lalu ubah data guru melalui impor/profil. Buka kembali daftar guru; data terbaru harus muncul tanpa harus menunggu TTL lima menit.
- Buka daftar siswa kelas VII A, lalu ubah siswa melalui manual/impor/profil/koreksi. Daftar kelas harus menampilkan data terbaru.
- Jalankan pemroses antrean profil. Setelah selesai, daftar siswa, guru, kelas, opsi guru, dan opsi kelas harus memuat data baru.
- Penulisan dokumen tunggal maupun `batch.commit()` harus membatalkan cache koleksi yang terdampak.

## Batas uji otomatis

Pengujian otomatis memakai Firestore tiruan dan pemeriksaan statis. Uji manual di atas tetap perlu dilakukan pada Firebase staging karena pengujian lokal tidak membuktikan bahwa Rules yang sudah dipublikasikan, indeks Firestore, akun autentikasi, dan konfigurasi produksi bekerja bersama secara nyata.
