# LAPORAN PERBAIKAN — jurnal dari jadwal, hemat kuota, keterhubungan

Dasar: zip yang Anda unggah (versi Anda, termasuk indeks No. KK, surat siswa, login orang tua). Perubahan Anda dipertahankan.

## 1. Jurnal dari jadwal kini terlihat di guru (dan benar di admin)
Temuan: fitur ini selama ini TIDAK berfungsi sama sekali.
* `AdmTugasJurnal` dideklarasikan dengan `const`, sehingga `window.AdmTugasJurnal` tidak pernah ada. Monitoring Jurnal tidak pernah menggabungkan
  jam dari Jadwal, dan "Terapkan jadwal" tidak pernah membuat tugas.
* Halaman admin pembuat tugas (`halaman()`) tidak dipanggil dari menu mana pun; sisi guru (`slotGuru`, `catatPresensi`, `simpanJurnal`) tidak dipakai halaman mana pun.
* Tugas yang tersimpan berstatus "Belum" tidak pernah diperbarui, sehingga tampil "Tidak masuk" walau guru sudah mengisi jurnal.

Penggantinya (lebih sederhana, tanpa menulis dokumen):
* `assets/js/jurnal-jadwal.js` = satu logika bersama: jam di Jadwal dihitung per tanggal (libur Kalender dilewati) dan dicocokkan dengan Jurnal Kelas yang sudah diisi.
* **Admin** Monitoring Jurnal memakainya (semua guru). **Guru** Pembelajaran > Jurnal: tombol "Jurnal belum diisi (n)" menampilkan jam dari Jadwal (30 hari) + presensi
  yang belum berjurnal; tombol **Isi jurnal** membuka formulir dengan tanggal, kelas, mapel, jam sudah terisi, dan tetap di tab yang sama. **Dashboard guru** menampilkan
  pengingat jurnal kelas yang belum diisi 7 hari terakhir. Hasil guru dan admin dari fungsi yang sama (terbukti sama persis dalam uji).
* Dihapus: `ADMIN/js/tugas-jurnal.js`, koleksi `jurnal_tugas` (kode, Rules, cadangan), kotak "Segarkan otomatis (60 dtk)", status "Sakit/Izin" yang tak pernah terisi.
  Dokumen `jurnal_tugas` lama (bila ada) tidak lagi dibaca; boleh dihapus lewat Firebase Console.

## 2. Hemat kuota (terukur; data uji: 15 guru, 15.000 nilai, 5.400 presensi, 1.950 jurnal, 720 jadwal)
| Halaman | Sebelum | Sesudah |
|---|---|---|
| Dasbor admin (dingin) | 23.476 | 413 (statistik berat atas permintaan atau otomatis bila data sudah di cache) |
| Dasbor guru (dingin) | 1.646 | 286 |
| Data Kelas admin | 1.493 | 1.115 (siswa tidak lagi dibaca dua kali) |
| Monitoring Nilai admin (memilih satu kelas) | seluruh nilai (15.000) | hanya nilai kelas itu |
| Leger/rapor/laporan admin | seluruh sekolah | per kelas (rekap semua kelas tetap penuh bila diminta) |
Sebelumnya (putaran lain): jadwal dipersempit untuk guru/orang tua, filter periode di server.

## 3. Keterhubungan: yang ditemukan dan diperbaiki
* **Presensi model baru tidak terbaca di mana-mana selain input presensi**: dasbor, rapor, laporan, Wali Kelas, dan Wali Siswa memakai `status` di tingkat dokumen,
  sedangkan model baru menyimpan di `rows`. Kini satu fungsi `ratakanPresensi` (util.js) dipakai semua pembaca.
* **Surat untuk Siswa** menulis ke `surat_siswa` tetapi tidak ada aturan Rules untuknya -> ditolak. Aturan ditambahkan (admin), plus ikut cadangan.
* **Rules presensi**: `spresOk` mensyaratkan `d.status`; dokumen model baru ditolak. Diperbaiki (model lama dan baru lolos).
* `sinkronHemat` membuang cache siswa yang baru dibaca (2x baca) -> diperbaiki.
* Nama hari tertulis dua kali di tanggal halaman Jurnal ("Senin, Senin, 23 Nov") -> diperbaiki.
* Sisa kode lama: blok `FC` lokal di monitoring.js, `FormTunggal`, `JENIS_NILAI`, alias `suratOrtu/suratSiswa` -> dihapus.

## 4. Belum bisa saya selesaikan / perlu keputusan
* **Orang tua dan Wali Siswa tidak melihat presensi model baru**: dokumen per pertemuan memuat siswa lain, dan Rules membatasi akses per `nis`. Solusi bersih = ringkasan
  presensi per siswa (struktur baru). Belum dikerjakan.
* Dialog `confirm()` bawaan browser masih dipakai di ~30 tempat (hanya Akademik yang memakai dialog sendiri). Penyeragaman ditunda: perlu mengubah banyak penangan klik menjadi async.
* Uji memakai Firestore tiruan: Security Rules asli belum teruji (uji di Rules Playground / Emulator).
* Tab guru yang terbuka sebelum jadwal diubah baru memakai jadwal baru setelah F5 atau habis masa cache (10 menit).
