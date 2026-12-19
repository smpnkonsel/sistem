# Laporan Tahap 4 — Permintaan Koreksi dan Ganti NIS

## Implementasi
- Menambahkan alur pengajuan koreksi untuk NIS, kelas, dan No. KK dari profil siswa dan kartu anak orang tua.
- Permintaan disimpan pada `sagu_koreksi` dengan ID deterministik `NIS_field`, sehingga hanya satu permintaan berstatus menunggu per siswa/kolom.
- Pemohon dapat melihat status dan catatan admin atas permintaannya sendiri.
- Menambahkan halaman admin **Pengaturan → Permintaan Koreksi** untuk menyetujui atau menolak permintaan.
- Persetujuan kelas/No. KK memakai `SiswaUmum.terapkan()` dan `SiswaUmum.simpan()` sehingga riwayat kelas dan indeks KK ikut diselaraskan.
- Persetujuan NIS memeriksa cadangan maksimal 1 jam, menolak NIS yang sudah dipakai, menampilkan jumlah dokumen terdampak, meminta konfirmasi, lalu memindahkan dokumen siswa dan memperbarui referensi lintas koleksi dalam batch maksimal 400 operasi.
- Migrasi NIS dibuat aman dijalankan ulang: seluruh referensi diperbarui lebih dahulu, sedangkan pemindahan dokumen master siswa dilakukan pada batch terakhir. Jika batch referensi gagal, NIS lama tetap ada dan admin dapat mengulangi persetujuan untuk melanjutkan.
- Pemeriksaan permintaan ganda menggunakan transaksi Firestore agar dua permintaan serentak untuk NIS/kolom yang sama tidak saling menimpa.

## Berkas berubah/baru
- `assets/js/siswa-umum.js`
- `assets/js/helper.js`
- `SISWA/profil/profil.html`
- `ADMIN/js/pengaturan.js`
- `assets/js/sidebar.js`
- `ADMIN/pengaturan/permintaan-koreksi.html` (baru)
- `uji/koreksi-nis.js` (baru)
- `uji/package.json`
- `LAPORAN_TAHAP_4_KOREKSI_NIS.md` (baru)

## Batasan dan catatan
- Firestore Rules belum diubah pada tahap ini; pembatasan akses server dikerjakan di Tahap 5. Jangan mengaktifkan pengajuan non-admin di produksi sebelum Rules Tahap 5 dipublikasikan.
- Persetujuan NIS membutuhkan cadangan yang diunduh di perangkat admin dalam 1 jam terakhir. Pastikan berkas cadangan tersimpan aman sebelum menyetujui.
- Query orang tua membaca daftar dokumen akun orang tua untuk menemukan relasi `anak[]` yang tidak dapat dicari dengan array-contains objek yang bentuknya tidak seragam.
- Migrasi NIS memperbarui field `nis` pada dokumen yang ditemukan di koleksi yang ditentukan. Dokumen yang menyimpan NIS dalam field bernama lain atau di dalam teks bebas tidak otomatis diubah.
- Pengujian Firebase aktif, Rules emulator, dan browser nyata belum dilakukan.
