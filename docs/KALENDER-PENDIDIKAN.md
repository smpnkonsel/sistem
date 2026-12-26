# Kalender Pendidikan (hari efektif)

Satu fungsi pusat: `cekHari('YYYY-MM-DD')` (assets/js/util.js) -> `{tanggal, efektif, tipe, alasan, diatur}`.
Dimuat sekali per periode oleh `Boot` (`Kalender.siap()`, lewat cache DB.list kalender + periode). Waktu = WITA (`hariIni()`, `menitSekarang()`, `hariKe()`), bukan jam perangkat.

Urutan penilaian: (1) agenda berjenis Libur di kalender (tipe: nasional, cuti, semester, sekolah, lainnya), (2) bukan hari sekolah (5/6 hari; Minggu selalu libur), (3) sebelum mulai belajar / sesudah selesai belajar, (4) efektif. Jenis Ujian/Kegiatan/Hari efektif tidak membuat hari libur.

Data (tanpa koleksi baru):
- `periode/<id>`: tglMulai, tglSelesai (semester), **tglMulaiBelajar, tglSelesaiBelajar, hariSekolah** (diatur di Akademik > Periode Akademik). Bila tanggal belajar kosong, sementara dipakai tanggal semester dan admin diberi peringatan.
- `kalender`: tanggal, sampai, jenis, **tipe** (opsional), ket. Diatur di Akademik > Kalender Akademik (tambah, ubah, hapus, impor Excel/CSV, periksa data pada hari libur). Aplikasi tidak menyertakan tanggal libur nasional bawaan.

Pemakai: dashboard (guru/admin/siswa), jurnal guru (kartu hari ini, form, simpan), presensi (hari kerja, form, simpan), peringatan dini, monitoring jurnal, rekap kehadiran (lewat `hariLibur()` -> `presensiEfektif`, rapor, laporan, wali kelas, analitik, ortu).
Materi & Tujuan Pembelajaran tidak terikat periode (tanpa ta/sem, tidak disaring semester).
Hak akses: kalender dan periode hanya dapat ditulis admin (firestore.rules). Penguncian jurnal/presensi saat libur dilakukan di aplikasi, bukan di rules.
