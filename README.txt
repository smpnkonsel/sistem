APLIKASI SEKOLAH — versi struktur baru (CSS & JS dipisah per bagian)
====================================================================

STRUKTUR FOLDER
---------------
assets/
  css/  style.css (gaya dasar + variabel warna), tema.css (variasi tampilan dari Pengaturan Aplikasi), sidebar.css
  js/   BERKAS INTI yang dipakai semua halaman:
        cache.js (CACHE PUSAT Memo: satu-satunya mesin cache), firebase-config.js (Firebase + lapisan data DB + kait penulisan), tema.js (mode warna/aksen/gaya), auth.js (login, profil, hak akses),
        helper.js (tabel Page, profil saya), util.js (KKTP & bobot per tingkat, nilai akhir, dll.),
        rapor.js (kop surat, rapor, RCHK bersama), laporan-umum.js (Rekap Presensi & Grafik), jurnal-jadwal.js (jurnal kelas dari jadwal: dipakai Admin & Guru), pesan.js (kirim notifikasi),
        dashboard.js (dasbor admin/guru), sidebar.js (menu), bantuan.js (isi tombol Bantuan), login.js (halaman masuk)
  image/, template/ (logo, templat impor Excel)

ADMIN/            css/ dan js/ berisi 6 berkas bagian:  data-master, akademik, monitoring, laporan, komunikasi, pengaturan
                  (+ import-umum.js bersama, import-guru/siswa/mapel.js untuk impor Excel, dipakai Data Master)
  data-master/  akademik/  monitoring/  laporan/  komunikasi/  pengaturan/   (halaman HTML tipis)
GURU/             css/ dan js/ berisi 8 berkas bagian: pembelajaran, presensi, penilaian, pembinaan, wali-kelas, wali-siswa, laporan, pengaturan
                  (+ komunikasi: tambahan agar guru bisa mengirim notifikasi ke orang tua)
  pembelajaran/ presensi/ penilaian/ pembinaan/ komunikasi/ walikelas/ walisiswa/ laporan/ pengaturan/
ORANGTUA/         (pengganti WALIMURID)  css/ dan js/: anak-saya, pengaturan
  anak-saya/ (Profil Anak, Kehadiran, Pelanggaran, Jadwal & Informasi)   pengaturan/ (Profil Saya)
login.html  setup.html  dashboard-admin.html  dashboard-guru.html  dashboard-orangtua.html  firestore.rules

Setiap halaman HTML hanya memuat berkas inti + css/js bagiannya, lalu memanggil satu fungsi, mis.
   Boot(()=>{AdmDataMaster.guru()})
Untuk mengubah sebuah halaman, cari fungsinya di berkas js bagian itu (mis. ADMIN/js/data-master.js > guru()).
Gaya khusus bagian ada di berkas css bagian yang sama namanya.

SINKRONISASI DATA MASTER
------------------------
Baca LAPORAN_SINKRONISASI.md (desain ID relasi, migrasi, penerapan aman). Modul: ADMIN/js/sinkron.js.

UJI OTOMATIS
------------
Folder uji/ : cd uji && npm install && npm test  (lihat uji/README.md). Jalankan setelah mengubah kode.

ATURAN KUOTA FIRESTORE
----------------------
Baca INSTRUKSI_FIRESTORE.md (wajib diikuti setiap perubahan kode) dan CATATAN_REVISI.md (audit + hasil ukur).

LANGKAH PEMASANGAN (wajib setelah mengganti berkas)
---------------------------------------------------
1. Firebase Console > Firestore > Rules: gabungkan isi firestore.rules (blok SAGU). Aturan BARU yang penting:
   KKTP guru (sagu_kktp), pesan guru->orang tua, RCHK diisi wali siswa, pelanggaran/pesan/surat dibaca orang tua,
   pendaftaran mandiri orang tua (sagu_pendaftaran + pencocokan NIS/nama anak).
2. Buka Dashboard Admin sekali (menyinkronkan hak akses). PENTING: guru perlu "Sinkron hak akses" agar field baru
   mapelAkses terisi (Pengaturan > Pemeliharaan Data > Sinkronkan kelas & hak akses).
3. Admin > Pengaturan > Profil Sekolah: isi 4 bagian (identitas sekolah, kepala sekolah, kop surat, tahun ajaran aktif).
4. Admin > Pengaturan > Pengaturan Aplikasi: atur tampilan dan (bila perlu) aktifkan pendaftaran orang tua mandiri.

RINGKASAN PERUBAHAN FITUR
-------------------------
ADMIN  Data Master: impor Excel + templat + tambah manual (Guru, Siswa); Data Kelas dengan "Lihat siswa"; Data Mapel 3 jenis
       (Mata Pelajaran/Kokurikuler/Ekstrakurikuler); Penugasan Terpadu A/B/C (C: cari nama atau NIS dari Data Siswa).
       Akademik: Jadwal tambah banyak sekaligus (banyak baris, banyak kelas, mapel & guru dari data); Kalender; Rapor.
       Monitoring: Nilai (formatif/sumatif per bab, STS, SAS, praktik), Jurnal (Jurnal Kelas & Jurnal Mengajar), RCHK. (Presensi Guru,
       Monitoring Presensi, Aktivitas Guru dihapus.)
       Laporan: Leger Nilai (naik/tidak naik, unduh CSV/Excel), Rekap Presensi, Laporan Siswa (pelanggaran semua guru), Grafik.
       Komunikasi: Notifikasi (pesan guru + kirim sebagai Kepala Sekolah), Surat (banyak siswa sekaligus, cetak/kirim).
       Pengaturan: Profil Sekolah 4 bagian; Akun Orang Tua (reset sandi, persetujuan pendaftaran); Pengaturan Aplikasi (mode warna,
       aksen, gaya, huruf, sudut + kendali sistem); Pemeliharaan (termasuk unduh cadangan JSON); tombol Bantuan di bilah atas.
GURU   Pembelajaran: Kelas, Mata Pelajaran (KKTP & bobot per tingkat), Materi (bab/subbab), Tujuan Pembelajaran (per subbab), Jurnal (2 jenis).
       Presensi: input mengikuti jadwal. Penilaian: jenis Formatif, Sumatif, STS, SAS, Praktik.
       Wali Kelas: hanya MELIHAT kemajuan RCHK. Wali Siswa: Siswa Binaan, Isi RCHK (harian), Rekap Harian/Bulan/Tahun.
ORANG TUA  Anak Saya: Profil, Kehadiran, Pelanggaran (menggantikan Rapor Digital), Jadwal & Informasi (+pesan & surat). Daftar mandiri di halaman masuk.

CATATAN TEKNIS
--------------
- Nama peran di database tetap "wali_murid" (agar akun lama tidak rusak); tampilan memakai istilah "Orang Tua".
- Email akun orang tua buatan admin kini ot<NIS>@ortu.belajar.id (akun lama wm...@wali.belajar.id tetap bisa dipakai).
- Reset sandi: email asli -> tautan reset lewat email; email otomatis -> dibuatkan username/sandi baru (akun lama tidak berlaku).
- STS = Sumatif Tengah Semester, SAS = Sumatif Akhir Semester (istilah "PST" pada permintaan dibaca sebagai STS; ubah di util.js: JENIS_NILAI).
- Aturan naik kelas: Tidak Naik bila mapel belum tuntas >= batas (bawaan 3, diatur di Pengaturan Aplikasi).
- Pencatatan aktivitas guru dimatikan (menu Aktivitas Guru dihapus).
- Pendaftaran mandiri langsung aktif hanya bila dokumen siswa berid NIS dan nama anak sama persis (tanpa memperhatikan huruf besar/kecil);
  selain itu masuk antrean persetujuan admin.
