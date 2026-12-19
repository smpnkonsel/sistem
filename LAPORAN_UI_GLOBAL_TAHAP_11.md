# LAPORAN PENGEMBANGAN SAGU — TAHAP 11
## Standardisasi Modal, Toggle, Toast, dan Loading

### Dasar pengerjaan
Pengerjaan dilanjutkan dari `SAGU-SPA-PARTIAL-RENDERING-TAHAP-10.zip`. Struktur folder, role, autentikasi, koleksi Firestore, dan alur bisnis dipertahankan.

### Perubahan utama
1. Menambahkan `assets/js/ui-global.js` sebagai layanan UI global yang hidup pada layout aplikasi.
2. Menambahkan `assets/css/ui-global.css` untuk modal konfirmasi, toast, spinner/loading, dan toggle.
3. Memasang CSS dan JS global pada empat shell autentikasi: admin, guru, siswa, dan orang tua. Layanan UI dimuat sebelum `auth.js`.
4. Mengganti konfirmasi bawaan browser pada alur penting menjadi `SAGUUI.confirm`, termasuk:
   - Sinkron indeks No. KK dan penghapusan kelas.
   - Perubahan penugasan terpadu yang belum disimpan.
   - Konflik dan penerapan jadwal serta penghapusan draf jadwal.
   - Penghapusan pesan, data pembinaan, dan paket soal.
   - Publikasi tugas dan ujian.
   - Pengiriman pesan massal.
   - Pengiriman ulang nilai online yang berpotensi menimpa nilai lain.
5. Mengarahkan dialog konfirmasi lama pada modul Akademik dan Komunikasi Admin ke modal global.
6. Mengarahkan toast helper utama dan helper modul terkait ke toast global.
7. Menambahkan pelacakan operasi Firestore compat (`get`, `set`, `update`, `delete`, `add`, `commit`) untuk mengaktifkan loading pada tombol yang memulai operasi. Form submit juga langsung mendapat indikator loading dan tombol dicegah dari pengiriman ganda.
8. Menstandarkan elemen yang memang memakai `role="switch"`; checkbox pemilihan banyak data tetap checkbox biasa.
9. Menyamakan overlay dan posisi tengah untuk keluarga modal lama yang digunakan modul, termasuk modal form, pratinjau, ujian, dan presensi, tanpa mengganti struktur formulirnya.
10. Modal konfirmasi memiliki tombol batal/aksi, dukungan Escape, klik overlay untuk batal, fokus awal, dan tampilan responsif.

### File baru
- `assets/js/ui-global.js`
- `assets/css/ui-global.css`
- `uji/ui-global.js`

### File yang diubah
- `dashboard-admin.html`
- `dashboard-guru.html`
- `dashboard-orangtua.html`
- `dashboard-siswa.html`
- `assets/js/helper.js`
- `assets/js/auth.js`
- `assets/js/pesan.js`
- `assets/js/nilai-online.js`
- `ADMIN/js/akademik.js`
- `ADMIN/js/komunikasi.js`
- `ADMIN/js/data-master.js`
- `ADMIN/js/susun-jadwal.js`
- `ADMIN/js/import-umum.js`
- `GURU/js/komunikasi.js`
- `GURU/js/tugas-online.js`
- `GURU/js/pembinaan.js`
- `GURU/js/bank-soal.js`
- `GURU/js/ujian.js`
- `GURU/js/util.js`
- `uji/package.json`

### Pengujian
- Pemeriksaan sintaks seluruh file JavaScript: lulus.
- `uji/ui-global.js`: lulus; memeriksa layanan UI dipasang pada empat role, API modal/toast/loading/toggle tersedia, dan tidak ada pemanggilan dialog browser bawaan di modul aplikasi.
- `uji/nilai-integrasi.js`: lulus.
- `uji/optimasi-firestore.js`: lulus.
- `uji/spa-partial.js`: 10 kontrak lulus.
- ZIP diuji integritasnya setelah dibuat.

### Batas pengujian
- Suite penuh yang membutuhkan `jsdom` belum dijalankan karena dependensi `jsdom` tidak tersedia di lingkungan offline.
- Belum dilakukan pengujian browser interaktif langsung pada hosting dan Firebase produksi.
- Loading otomatis terhubung ke submit form dan operasi Firestore compat yang dimulai dari tombol. Operasi lokal murni/non-Firestore yang sangat panjang perlu memakai `SAGUUI.withButton(button, async () => ..., 'Memproses...')` secara eksplisit agar indikator mengikuti proses tersebut secara presisi.
- Beberapa modal formulir kompleks tetap memakai markup dan pengelola isi modul masing-masing, tetapi overlay, posisi, ukuran maksimum, dan gaya dasarnya telah diselaraskan melalui CSS global. Struktur isi tidak dipaksa menjadi satu template generik agar risiko perubahan alur lama tetap rendah.

### Keamanan dan data
- Tidak mengubah Firestore Rules.
- Tidak mengubah nama koleksi atau skema database.
- Tidak mengubah role atau aturan hak akses.
- Tidak menghapus data pengguna.
