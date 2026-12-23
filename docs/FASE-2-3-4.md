# SAKTI-baru — Fase 2, 3, dan 4

## Fase 2 — Status, riwayat, penempatan per periode, guru pengganti
- **Status siswa** AKTIF/PINDAH/LULUS/KELUAR/NONAKTIF dan **status guru** AKTIF/PENSIUN/PINDAH/CUTI/NONAKTIF (`ADMIN/js/status.js`, halaman Data Master › Status dan Riwayat Siswa/Guru, Alumni).
  - Wajib: tanggal efektif + alasan. Tanggal di masa depan disimpan sebagai rencana dan diterapkan otomatis saat tanggalnya tiba (saat Admin membuka halaman, atau saat periode diaktifkan).
  - Siswa keluar kelas aktif (kelas dikosongkan, `kelasTerakhir` disimpan), akun dinonaktifkan (Lulus: bisa dipilih), keanggotaan periode berjalan diakhiri. Nilai, presensi, tugas, ujian, rapor **tidak disentuh**.
  - Guru Pensiun/Pindah/Nonaktif: akun nonaktif, penugasan periode aktif ditandai `berakhir` (riwayat tetap), wali kelas dilepas, hak akses disinkronkan ulang. Cuti hanya dicatat.
  - Riwayat tambah-saja di `sakti_status_riwayat` (objek, status sebelum/baru, tanggal perubahan/efektif, alasan, admin).
- **Guru pengganti** (Akademik › Guru Pengganti): menampilkan kelas/mapel/wali yang ditinggalkan, membuat penugasan baru, tidak mengubah nilai/jurnal lama; bentrok dengan guru lain dilewati dan dilaporkan.
- **Penempatan per periode**: `sakti_siswa_periode/{periodeId}_{NIS}` dan `sakti_kelas_periode/{periodeId}_{kelas}`.
  - Persiapan Semester Baru: Admin memutuskan tiap siswa (NAIK/TINGGAL/PINDAH/LULUS/KELUAR), **tidak ada kenaikan otomatis**. Diterapkan saat periode tujuan diaktifkan; dapat diulang (resumable). Penempatan periode lama dicatat sebelum berganti.
  - Siswa dan orang tua: halaman **Riwayat Akademik** (kelas per periode + rapor).
  - Riwayat sebelum Fase 2 tidak dapat direkonstruksi; pencatatan dimulai saat periode berikutnya diaktifkan.

## Fase 3 — nama koleksi `sakti_`
Aplikasi belum dipakai dan belum punya data lama, jadi **tidak ada migrasi**: database baru langsung memakai `sakti_*`.
Kode tetap memakai nama logis (`users`, `nilai`, …); `assets/js/firebase-config.js` memetakannya ke nama fisik sesuai `tools/peta-koleksi.json` (mis. `users` → `sakti_pengguna`). `firestore.rules` memakai nama `sakti_*`.

## Fase 4 — Monitoring, rules, sidebar
- **Monitoring Kelengkapan Data** (Monitoring › …): siswa tanpa kelas, guru tanpa penugasan, kelas tanpa wali, mapel belum terhubung, penugasan yatim, jadwal, akun tidak sesuai status master, duplikat, nilai/presensi/jurnal/rapor periode aktif; status Lengkap / Belum lengkap / Perlu pemeriksaan / Bermasalah dengan tautan Perbaiki.
- **Rules**: penguncian periode ditutup untuk presensi, nilai, jurnal, pelanggaran, catatan, remedial, pengayaan, pesan, materi, TP, evaluasi, rapor, tugas, ujian; aturan koleksi baru; pemeriksa sintaks ringan di `npm run cek`; skenario di `tests/rules.test.js`.
- **Sidebar**: Admin disusun ulang (Data Master, Akademik, Monitoring, Laporan, Komunikasi, Arsip, Pengaturan); Siswa dan Orang Tua mendapat Riwayat Akademik.

## Belum dikerjakan / keputusan yang perlu Anda ambil
- `sakti_orang_tua` sebagai master terpisah: orang tua masih akun `wali_murid` di `sakti_pengguna` dengan `anakNis`. Memisahkan master perlu rancangan relasi + migrasi tambahan.
- `sakti_arsip_periode`: metadata arsip disimpan pada dokumen `sakti_periode` (`ringkasanArsip`), tidak ada koleksi terpisah.
- Penugasan guru masih per **tahun ajaran** (Ganjil dan Genap berbagi penugasan); jadwal belum per periode.
- Menu Siswa "Tujuan Pembelajaran"/"Jadwal Belajar", menu Orang Tua "Nilai dan Perkembangan"/"Notifikasi" tidak ditambahkan karena halamannya belum ada (aturan: tidak ada menu tanpa halaman). Sidebar Guru tidak diubah.
- Batas kehadiran/pelanggaran masih satu nilai global.
- Pemindaian "data tanpa periode" tetap di Pemeliharaan Data.
