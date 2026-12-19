# LAPORAN PERBAIKAN SAGU — TAHAP 10
## SPA Hybrid dan Partial Rendering

### 1. Basis pekerjaan

Pekerjaan dilakukan dari arsip terakhir **SAGU-OPTIMASI-FIRESTORE-TAHAP-9.zip**, bukan dari ZIP tahap sebelumnya. Struktur folder, koleksi Firestore, autentikasi, dan aturan akses yang sudah ada dipertahankan.

### 2. Perubahan utama

- Router di `assets/js/sidebar.js` menggunakan Fetch + History API (`pushState` dan `popstate`).
- Saat berpindah menu internal, hanya isi `#main` yang diganti. Elemen sidebar `#side`, bilah atas `#top`, profil, pemilih periode, dan layout halaman tetap berada di DOM yang sama.
- Skrip global dan skrip halaman dimuat satu kali per tab. Skrip inline `Boot(...)` tetap dijalankan setiap kali halaman dikunjungi agar modul yang sudah dimuat dapat menginisialisasi konten baru.
- URL aset relatif dari halaman tujuan diubah menjadi URL absolut sebelum konten dimasukkan ke halaman aktif. Ini mencegah gambar, tautan, dan aset relatif mengikuti alamat halaman sebelumnya.
- Permintaan navigasi sebelumnya dibatalkan ketika pengguna memilih menu lain dengan cepat.
- Tombol Back/Forward browser ditangani melalui `popstate`.
- Kegagalan memuat halaman ditampilkan di area konten; router tidak lagi otomatis menjalankan fallback `location.href` yang memuat ulang seluruh dokumen.
- Ditambahkan indikator loading/skeleton khusus area konten. Sidebar dan bilah atas tidak ikut dikosongkan.
- Ditambahkan event lifecycle `sagu:page-leave` dan `sagu:page-ready` agar modul dapat melepas listener saat konten lama ditinggalkan.

### 3. Penyimpanan dan navigasi yang diperbaiki

- Tambah data manual di Data Master mempertahankan halaman dan memperbarui tabel melalui fungsi pemuatan tabel yang sudah ada.
- Impor siswa, guru, dan mapel tidak lagi memanggil `location.reload()`; setelah berhasil, halaman aktif diperbarui melalui router parsial.
- Perubahan tahun pelajaran dan semester meminta pemuatan ulang area utama saja.
- Navigasi hasil tugas, daftar tugas, daftar ujian, arsip komunikasi, serta navigasi yang dijaga oleh form input nilai diarahkan melalui router internal.
- Penjaga navigasi input nilai dilepas saat route lama ditinggalkan agar tidak menumpuk atau mengganggu halaman berikutnya.
- Listener Escape pada modal paket soal dipasang pada modal itu sendiri, bukan berulang pada `document`.

### 4. File yang diubah

- `assets/js/sidebar.js`
- `assets/css/sidebar.css`
- `ADMIN/js/data-master.js`
- `ADMIN/js/import-siswa.js`
- `ADMIN/js/import-guru.js`
- `ADMIN/js/import-mapel.js`
- `ADMIN/js/komunikasi.js`
- `GURU/js/tugas-online.js`
- `GURU/js/ujian.js`
- `GURU/js/penilaian.js`
- `GURU/js/paket.js`
- `SISWA/js/tugas-kerjakan.js`
- `SISWA/js/ujian-kerjakan.js`
- `SISWA/js/ujian.js`
- `GURU/js/kerjakan.js`
- `uji/spa-partial.js`
- `uji/package.json`

### 5. Pengujian

Berhasil dijalankan:

- Pemeriksaan sintaks seluruh file JavaScript (`node --check`).
- 10 pemeriksaan kontrak SPA partial rendering (`uji/spa-partial.js`).
- Uji integrasi nilai, periode, cache, dan remedial (`uji/nilai-integrasi.js`).
- Uji kontrak optimasi cache, TTL, invalidasi setelah pengumpulan, privasi cache, dan audit listener (`uji/optimasi-firestore.js`).
- Pemeriksaan integritas ZIP (`unzip -t`).

Belum dapat dijalankan:

- Suite penuh berbasis jsdom: pemasangan dependensi `jsdom` mengalami timeout saat `npm install`.
- Uji browser end-to-end pada sesi ini: browser lokal menolak akses ke server pengujian dengan `ERR_BLOCKED_BY_ADMINISTRATOR`.
- Uji Firebase produksi/Firestore Emulator: belum dilakukan.

### 6. Catatan kompatibilitas

Navigasi yang memang menyangkut perubahan autentikasi, login/logout, pergantian identitas akun, dan pengalihan akses yang ditolak tetap memakai navigasi dokumen penuh. Ini disengaja agar sesi dan pemeriksaan hak akses tidak tertukar.

SPA ini memakai ulang modul JavaScript yang telah dimuat, lalu menjalankan ulang callback `Boot` halaman. Modul yang mempunyai pekerjaan latar atau listener khusus harus tetap mengikuti lifecycle `sagu:page-leave`; pengujian interaksi browser semua halaman masih diperlukan sebelum menyatakan seluruh modul bebas dari efek samping navigasi.

### 7. Batas cakupan tahap ini

Tahap ini memprioritaskan keluhan utama: perpindahan menu dan penyimpanan data tidak boleh memuat ulang seluruh layar. Sistem loading tombol untuk seluruh aplikasi, penggantian semua `alert/confirm/prompt`, standardisasi semua toggle, serta persistensi lengkap draft/filter setiap modul belum dinyatakan selesai pada tahap ini.

### 8. Cara memasang

Cadangkan versi hosting saat ini, ekstrak ZIP tahap 10, lalu unggah isi folder ke lokasi hosting yang sama dengan struktur folder dipertahankan. Setelah unggah, lakukan hard refresh satu kali untuk memastikan browser mengambil `sidebar.js` dan CSS terbaru. Uji terutama tambah/edit/hapus siswa, impor siswa, navigasi Back/Forward, serta perpindahan menu Admin dan Guru.
