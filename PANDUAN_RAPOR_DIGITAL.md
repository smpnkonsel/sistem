# Panduan SAGU Tahap 6 — Rapor Digital

## Fitur
- Siswa dapat melihat rapor yang telah diterbitkan admin sekolah pada menu Akademik > Rapor Digital.
- Orang tua/wali murid dapat memilih anak (jika lebih dari satu) dan melihat rapor yang telah diterbitkan.
- Pengguna dapat mencetak rapor atau memilih Simpan sebagai PDF melalui dialog cetak browser.
- Rapor draf dan diperiksa tidak ditampilkan kepada siswa/orang tua.
- Data rapor tetap berasal dari alur yang sudah ada: wali kelas menyusun dan memeriksa, admin menerbitkan.

## File baru
- `SISWA/akademik/rapor.html`
- `SISWA/js/rapor-digital.js`
- `ORANGTUA/akademik/rapor.html`

## File yang diperbarui
- `assets/js/sidebar.js` — menambahkan tautan Rapor Digital untuk siswa dan orang tua.
- `firestore.rules` — siswa dapat membaca dokumen rapor miliknya jika status `terbit`. Akses orang tua tetap dibatasi melalui `anakNis`.

## Alur penggunaan
1. Guru wali kelas menyusun rapor dari nilai dan presensi.
2. Wali kelas melengkapi sikap/catatan dan menandai rapor `diperiksa`.
3. Admin membuka Akademik > Rapor (Penerbitan), lalu menerbitkan rapor.
4. Siswa membuka menu Rapor Digital; orang tua membuka menu Anak Saya > Rapor Digital Anak.
5. Pilih periode dan tekan Cetak / Simpan PDF.

## Penerapan
Cadangkan `firestore.rules` lama, lalu gabungkan perubahan akses `sagu_rapor` dengan aturan aktif proyek Firebase. Jangan mengganti aturan lain yang digunakan aplikasi. Deploy rules setelah pemeriksaan. Halaman memakai `where('nis','==',...)` dan `where('status','==','terbit')` agar sesuai dengan aturan keamanan Firestore.

## Batas pengujian
Pemeriksaan sintaks JavaScript dan struktur ZIP dapat dilakukan lokal. Pengujian login multi-peran, pembacaan Firestore Rules, dan cetak PDF harus dilakukan pada proyek Firebase sekolah karena kredensial serta data sekolah tidak tersedia di lingkungan pengembangan.
