# Laporan Tahap 3 — Profil Mandiri dan Antrian Sinkronisasi

## Ringkasan

Tahap 3 menambahkan alur perubahan profil mandiri untuk guru, siswa, dan orang tua. Pengguna non-admin hanya mengubah data diri atau biodata anak yang terhubung pada akunnya. Perubahan lintas dokumen diproses melalui `sagu_sinkron` oleh admin, tanpa polling.

## Perubahan

1. `assets/js/guru-umum.js`
   - Menambahkan `GuruUmum.sinkronProfil(me, u)`.
   - Memvalidasi nama, NIP, dan HP dengan aturan GuruUmum.
   - Memeriksa NIP duplikat bila pembacaan diizinkan; jika Rules menolak pembacaan, pemeriksaan dilewati.
   - Memperbarui `sagu_users/{uid}` dan mencoba memperbarui `sagu_guru/{me.guruDocId}` tanpa memindahkan ID dokumen.
   - Saat nama berubah, mencoba memperbarui field `guru` pada penugasan milik guru.
   - Membuat/menimpa antrean `sagu_sinkron/guru_{uid}` dan membuang cache terkait.
   - Mengembalikan `adminIkut:false` bila pembaruan Data Guru/penugasan/antrian tidak seluruhnya berhasil.

2. `assets/js/siswa-umum.js`
   - Menambahkan `SiswaUmum.sinkronProfil(me, nis, u)`.
   - Menggunakan `olah(..., {parsial:true})` untuk validasi bidang profil yang boleh diubah.
   - Membatasi siswa ke NIS sendiri dan orang tua ke NIS anak yang ada pada `ME.anak`.
   - Menulis hanya bidang siswa yang berubah pada `sagu_siswa/{nis}`.
   - Siswa memperbarui dokumen `sagu_users` miliknya; orang tua hanya memperbarui salinan `anak[]` pada dokumen miliknya.
   - Membuat/menimpa `sagu_sinkron/siswa_{nis}` dan membuang cache kelas/siswa terkait.

3. `assets/js/helper.js`
   - Memperluas `rambatSiswa()` agar nama pada akun pengguna dengan role `siswa` dan NIS yang sama ikut diperbarui.
   - Mempertahankan snapshot kelas pada catatan lama; kelas aktif pada penugasan wali siswa dan salinan akun orang tua tetap diselaraskan.
   - Mengubah `ProfilSaya()` sesuai peran: guru, orang tua, dan admin.
   - Profil guru: nama, NIP, HP, foto dapat diperbarui; email readonly.
   - Profil orang tua: nama, HP, foto, serta kartu biodata setiap anak (nama, L/P, agama, HP). NIS, kelas, dan No. KK readonly.
   - Jika `izinKoreksiSendiri === false`, bidang profil non-admin readonly dan keterangan ditampilkan.
   - Menambahkan tombol Ajukan koreksi sebagai pengantar fitur Tahap 4.

4. `SISWA/profil/profil.html`
   - Mengambil biodata dari dokumen `sagu_siswa/{ME.nis}`.
   - Menampilkan NIS/NISN dari `ME.nis`, kelas dan No. KK readonly.
   - Menyediakan edit nama, L/P, agama, HP, dan foto, serta tetap mempertahankan fitur ganti kata sandi.
   - Menambahkan tombol Ajukan koreksi untuk NIS/kelas/No. KK (fitur pengajuan aktif pada Tahap 4).

5. `ADMIN/js/sinkron.js`
   - Menambahkan `Sinkron.prosesAntrianProfil()` yang membaca `sagu_sinkron` satu kali dengan `limit(50)`.
   - Jenis siswa diproses melalui `rambatSiswa`; jenis guru memperbarui `sagu_kelas.wali` untuk dokumen dengan `waliId` yang cocok.
   - Dokumen antrean hanya dihapus setelah pemrosesan berhasil.
   - Menambahkan badge antrean dan `Sinkron.bukaAdmin()`.

6. `assets/js/auth.js`
   - Memanggil pemroses antrean otomatis maksimal sekali per 10 menit per sesi admin saat membuka Dashboard Admin, Data Siswa, Data Guru, atau Data Kelas.
   - Tidak menggunakan polling.

7. `ADMIN/js/pengaturan.js`
   - Menambahkan tombol manual **Proses maksimal 50 perubahan** pada Pemeliharaan Data.

8. Halaman pemuatan script
   - `GURU/pengaturan/profil.html`: memuat `guru-umum.js`.
   - `ORANGTUA/pengaturan/profil.html`: memuat `siswa-umum.js`.
   - `SISWA/profil/profil.html`: memuat `siswa-umum.js`.
   - `GURU/js/pengaturan.js`: memperbarui komentar yang sebelumnya menyatakan nama/NIP hanya diubah admin.

9. Pengujian
   - `uji/profil-sinkron.js`: uji sinkron profil guru, siswa, dan orang tua.
   - `uji/antrian-profil.js`: uji pemrosesan antrean siswa/guru.
   - `uji/package.json`: memasukkan dua uji baru ke skrip test dan test:cepat.

## Berkas berubah/ditambahkan

- `ADMIN/js/pengaturan.js`
- `ADMIN/js/sinkron.js`
- `GURU/js/pengaturan.js`
- `GURU/pengaturan/profil.html`
- `ORANGTUA/pengaturan/profil.html`
- `SISWA/profil/profil.html`
- `assets/js/auth.js`
- `assets/js/guru-umum.js`
- `assets/js/helper.js`
- `assets/js/siswa-umum.js`
- `uji/package.json`
- `uji/profil-sinkron.js` (baru)
- `uji/antrian-profil.js` (baru)

## Pengujian yang dilakukan

- `node --check` seluruh berkas JavaScript proyek: lulus.
- Pemeriksaan sintaks inline script pada tiga halaman profil yang berubah: lulus.
- Pemeriksaan 1.175 referensi script lokal pada seluruh HTML: 0 referensi hilang.
- `node uji/guru-umum.js`: lulus.
- `node uji/siswa-umum.js`: lulus.
- `node uji/profil-sinkron.js`: lulus.
- `node uji/antrian-profil.js`: lulus.
- `npm test` lengkap tidak dijalankan karena `node_modules` tidak tersedia pada lingkungan kerja.
- Belum diuji pada browser nyata dan Firebase proyek aktif/emulator.

## Catatan batasan dan keamanan

- `firestore.rules` tidak diubah pada Tahap 3. Pembatasan otorisasi sisi server akan dikerjakan pada Tahap 5; sebelum Rules Tahap 5 dipublikasikan, jangan menganggap pembatasan UI sebagai pengamanan server.
- Pemeriksaan NIP guru bersifat best-effort bila Rules melarang pembacaan indeks guru.
- Tombol Ajukan koreksi pada profil siswa/orang tua saat ini menampilkan keterangan bahwa fitur akan diaktifkan pada Tahap 4; belum membuat dokumen koreksi.
- Pemroses otomatis mengambil maksimal 50 antrean per pemanggilan. Tombol manual juga memproses maksimal 50 per klik.
