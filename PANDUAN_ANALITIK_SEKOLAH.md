# Panduan SAGU Tahap 7 — Dashboard Analitik Sekolah

## Fitur
- Ringkasan jumlah siswa dan kelas pada periode aktif.
- Persentase kehadiran berdasarkan catatan presensi efektif; hari libur sekolah dikecualikan.
- Rata-rata nilai per kelas.
- Jumlah pengumpulan tugas, jumlah jawaban ujian, dan status penilaian.
- Monitoring rapor draf, diperiksa, dan diterbitkan.
- Filter satu kelas atau seluruh sekolah, muat ulang data, dan cetak ringkasan.

## File baru
- `ADMIN/laporan/analitik.html`
- `ADMIN/js/analitik.js`
- `ADMIN/css/analitik.css`

## File diperbarui
- `assets/js/sidebar.js`: menambahkan menu Dashboard Analitik pada Admin Sekolah.
- `firestore.rules`: admin sekolah diberi izin baca pada subkoleksi `tugas_online/{id}/pengumpulan` dan `ujian/{id}/jawaban` agar statistik partisipasi dapat dihitung. Izin tulis tidak ditambahkan.

## Cara menggunakan
1. Masuk dengan akun Admin Sekolah.
2. Buka menu Laporan > Dashboard Analitik.
3. Pilih Semua Kelas atau satu kelas.
4. Tekan Muat Analitik.
5. Tekan Muat Ulang untuk membaca ulang data terbaru; tekan Cetak Ringkasan untuk mencetak halaman.

## Definisi perhitungan
- Kehadiran = jumlah catatan berstatus Hadir dibagi seluruh catatan presensi efektif (Hadir, Izin, Sakit, Alpa) pada periode aktif, setelah hari libur dikecualikan.
- Rata-rata nilai per kelas = rata-rata seluruh catatan nilai pada periode aktif untuk kelas tersebut. Ini adalah ringkasan nilai mentah, bukan nilai akhir rapor per siswa.
- Tugas/Ujian terkumpul = jumlah dokumen pada subkoleksi pengumpulan/jawaban untuk tugas/ujian yang cocok dengan periode dan filter kelas.
- Rapor = dokumen rapor periode aktif, dikelompokkan menurut status.

## Catatan performa dan keamanan
- Pembacaan detail subkoleksi dilakukan saat admin menekan Muat Analitik. Banyaknya pembacaan bertambah seiring jumlah tugas dan ujian pada periode aktif.
- Perubahan Firestore Rules harus digabungkan dengan aturan proyek yang sedang digunakan. Jangan menimpa aturan lain.
- Aturan baru hanya menambahkan hak baca untuk admin pada dua subkoleksi; tidak memberi hak tulis atau membuka akses untuk siswa/orang tua.
- Pastikan akun admin memang memiliki role `admin_sekolah` pada dokumen profil pengguna.

## Batas pengujian
Pemeriksaan sintaks JavaScript dan struktur ZIP dilakukan secara lokal. Login, agregasi Firestore, Chart.js dari CDN, dan aturan akses perlu diuji pada proyek Firebase sekolah. Statistik mengikuti konsistensi data yang sudah tersimpan; data lama yang tidak memiliki tahun pelajaran/semester dapat dianggap periode aktif sesuai perilaku DB SAGU.
