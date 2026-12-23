# SAKTI-baru — Fase 1: Periode Akademik, Persiapan Semester, Tutup Semester, Arsip

Fase 1 **tidak mengubah data lama dan tidak mengganti nama koleksi** (`sagu_*` tetap; penggantian ke `sakti_*` ada di Fase 3).

## Yang berubah

| Area | Perubahan |
|---|---|
| Sumber periode | Periode aktif hanya dari `sagu_pengaturan/utama` (`ta`, `sem`, `periodeId`). Pilihan `taPilih/semPilih` di localStorage **dihapus** (dibersihkan otomatis saat aplikasi dibuka). Cache `pengaturan` 10 → 2 menit, sehingga pergantian periode terlihat pengguna lain paling lama sekitar 2 menit tanpa hapus cache manual. |
| Entitas periode | Koleksi baru `sagu_periode`, id = `2026-2027_GANJIL`. Status: `draf` → `aktif` → `selesai` → `ditutup`. |
| `periodeId` | Setiap dokumen yang ditulis dengan `ta` + `sem` otomatis diberi `periodeId` (satu titik: `Rel.cap` di `firebase-config.js`, semua jalur tulis). Dokumen lama **tidak perlu dimigrasi**: rules menghitung ID periode dari `ta`+`sem`. |
| Halaman Admin | `Akademik > Periode Akademik`, `Persiapan Semester Baru`, `Tutup Semester`, dan `Arsip > Arsip Periode` (modul `ADMIN/js/periode.js`). |
| Penguncian | `firestore.rules`: fungsi `periodeTutup()` menolak buat/ubah/hapus pada `presensi, nilai, jurnal, pelanggaran, catatan, remedial, pengayaan, pesan, materi, tp, evaluasi, rapor` bila periodenya `ditutup` (admin pun ditolak). |
| Koreksi arsip | `Tutup Semester > Buka kunci untuk koreksi` (wajib alasan ≥10 karakter), lalu tutup kembali. Semua aktifkan/tutup/buka kunci ditulis **atomik** bersama `sagu_log_perubahan` (tambah-saja). |
| Mode arsip | Pemilih "Arsip …" di topbar (Admin & Guru), hanya baca, per tab (sessionStorage), dengan spanduk kuning. `DB.add/update/remove` menolak saat mode arsip. |
| Topbar | Lencana `2026/2027 · GANJIL` (Admin: klik menuju Periode Akademik). Dua `<select>` lama dihapus. |
| Sidebar Admin | Disusun ulang sesuai Bagian 8.2 **hanya untuk halaman yang ada**; penugasan guru dipindah ke Akademik; grup **Arsip** baru. |
| Pengaturan Aplikasi | Form "Tahun Ajaran Aktif" menjadi "Batas Kehadiran dan Pelanggaran"; ta/semester tidak lagi diubah di sini (menghilangkan sumber periode kedua). |
| Perbaikan | Objek `Periode` lama di `pengaturan.js` diganti nama `PenandaPeriode` (bentrok global). |

## Alur pergantian semester
1. `Periode Akademik`: buat tahun ajaran baru (draf).
2. `Persiapan Semester Baru`: pilih periode tujuan, lihat kesiapan (siswa tanpa kelas, kelas tanpa wali, penugasan), salin penugasan antar-tahun bila perlu, konfirmasi, **aktifkan**. Periode lama otomatis `selesai`; hak akses guru disinkronkan ulang.
3. `Tutup Semester`: pilih periode `selesai` → Periksa kelengkapan → centang persetujuan → Tutup. Periode **aktif tidak bisa ditutup** (mencegah semua input terkunci).
4. `Arsip Periode`: lihat Leger / Rekap Presensi / Laporan Siswa periode lama (hanya baca) dan riwayat perubahan.

## Penyimpangan dari prompt (disengaja, dijelaskan)
- Dokumen data memakai `ta` + `sem` + `periodeId`, bukan field `tahunAjaran`/`semester` terpisah (menghindari duplikasi di ratusan ribu dokumen). Dokumen `sagu_periode` memuat `tahunAjaran` dan `semester`.
- Batas kehadiran/pelanggaran masih satu nilai global, belum per periode.
- Penguncian belum mencakup `tugas_online`, `ujian`, `presensi_siswa`, `rchk` (belum terbukti membawa `ta`/`sem`), dan menu siswa/orang tua "Riwayat Akademik" belum ada.

## Belum dikerjakan (Fase 2–4)
Lihat docs/FASE-2-3-4.md.

## Pengujian
Lihat `docs/LAPORAN-PENGUJIAN.md`.

## Pemasangan
1. Salin ke hosting seperti biasa; **deploy `firestore.rules` terbaru** (tanpa ini penguncian semester tidak berlaku).
2. Admin membuka `Akademik > Periode Akademik` sekali: periode aktif yang ada otomatis tercatat di `sagu_periode`.
3. Tidak perlu migrasi data.
