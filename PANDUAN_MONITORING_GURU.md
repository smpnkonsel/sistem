# Panduan SAGU Tahap 8 — Manajemen Sekolah dan Monitoring Guru

## Fitur
- Admin melihat daftar akun guru dan ringkasan aktivitas per guru.
- Ringkasan mencakup jumlah penugasan mengajar, jurnal pada rentang tanggal, tugas online, ujian online, serta catatan presensi guru.
- Admin mencatat presensi guru secara manual dengan status Hadir, Izin, Sakit, atau Alpa.
- Satu catatan presensi per guru per tanggal; penyimpanan memakai ID `uid_YYYY-MM-DD`, sehingga pencatatan ulang pada tanggal yang sama memperbarui catatan sebelumnya.
- Riwayat presensi dapat difilter berdasarkan rentang tanggal dan dicetak.

## Menu
Admin Sekolah > Monitoring > Monitoring Guru.

## Sumber data
- Akun: `sagu_users` (role guru).
- Penugasan: `sagu_penugasan`.
- Jurnal: `sagu_jurnal`.
- Tugas online: `sagu_tugas_online`.
- Ujian online: `sagu_ujian`.
- Presensi guru: `sagu_presensiguru`.

## Keamanan
Aturan Firestore proyek ini telah memiliki izin `sagu_presensiguru` untuk admin saja (baca dan tulis). Halaman hanya mengizinkan peran Admin Sekolah. Tetap periksa aturan aktif proyek dan gabungkan perubahan secara hati-hati; jangan mengganti seluruh rules proyek bersama.

## Batasan
- Presensi guru pada tahap ini adalah input manual oleh admin, bukan absensi GPS, biometrik, atau otomatis.
- Ringkasan aktivitas merupakan indikator jumlah data, bukan penilaian kinerja formal atau evaluasi kualitas mengajar.
- Penghitungan jurnal mengikuti rentang tanggal; daftar penugasan/tugas/ujian menunjukkan data yang tersimpan untuk periode aktif sesuai metadata.
- Pengujian autentikasi dan Firestore langsung harus dilakukan pada proyek sekolah. Tidak tersedia kredensial uji maupun Firebase Emulator di lingkungan pengembangan.
