# LAPORAN SINKRONISASI DATA MASTER (Single Source of Truth)

## 1. Apa yang dibangun, dan apa yang TIDAK (jujur)
Kode asli mereferensikan **kelas, mapel, dan guru lewat NAMA (teks)** di puluhan ribu baris yang menyaring dengan `x.mapel == 'IPA'`.
Mengganti seluruhnya menjadi ID-saja berarti menulis ulang hampir semua halaman dan memigrasi semua data sekaligus, tanpa bisa
diuji pada data asli Anda. Maka yang saya bangun adalah model **hibrid yang aman**:

| Master | Identitas tetap | Catatan membawa | Perubahan nama |
|---|---|---|---|
| Siswa | NIS (id dokumen) | `nis` (sudah ada) | nama dirambatkan ke semua catatan; **kelas lama tidak ditimpa** |
| Guru | `guruId` = uid akun | `guruId` (sudah ada) | dirambatkan ke 15 koleksi + akun + nama wali kelas |
| Kelas | `kelasId` = id dokumen kelas | **`kelasId` (baru)** | tidak ada operasi ganti-nama kelas di aplikasi; ID siap bila ada |
| Mapel | `mapelId` = id dokumen mapel | **`mapelId` (baru)** | dirambatkan ke 14 koleksi + KKTP (kunci dokumen ikut pindah) |
| Tahun pelajaran | `ta` + `sem` (string stabil, mis. 2026/2027) | `ta`,`sem` (sudah ada) | tidak ada master tahun terpisah; tidak diubah |

Nama pada catatan tetap disimpan sebagai **salinan tampilan yang disinkronkan**, bukan dibaca dari master pada setiap tampilan.
Itu keputusan sadar: halaman-halaman yang ada tetap bekerja tanpa ditulis ulang. Bila ingin tampilan sepenuhnya "baca nama dari
master berdasarkan ID", itu pekerjaan terpisah yang kini bisa dilakukan bertahap karena ID sudah ada di catatan.

Tidak ada koleksi yang diganti nama, tidak ada data yang dihapus, desain HTML/CSS tidak diubah, struktur folder sama.

## 2. Daftar file yang berubah (putaran ini)
Baru: `ADMIN/js/sinkron.js`
Diubah: `assets/js/firebase-config.js`, `assets/js/helper.js`, `assets/js/util.js`, `assets/js/auth.js`, `assets/js/rapor.js`,
`assets/js/laporan-umum.js`, `assets/js/dashboard.js`, `ADMIN/js/data-master.js`, `ADMIN/js/import-siswa.js`, `ADMIN/js/laporan.js`,
`ADMIN/js/pengaturan.js`, `GURU/js/laporan.js`, `GURU/js/penilaian.js`, 28 berkas HTML admin (hanya menambah satu tag skrip
`sinkron.js`), `uji/run.js`, `uji/package.json`.
(Perubahan putaran sebelumnya: lihat `CATATAN_REVISI.md`.) Zip berisi SELURUH proyek, bukan hanya berkas yang berubah.

## 3. Perubahan per modul
* **firebase-config.js** — `Rel` (peta nama→ID dari master, dimuat saat Boot) dan **pembubuhan `kelasId`/`mapelId` otomatis pada setiap
  penulisan** ke 16 koleksi relasional lewat kait penulisan yang sama dengan invalidasi cache (berlaku untuk halaman mana pun,
  termasuk batch). `DB.add/update/remove` memanggil `Sinkron` (nama kembar, riwayat kelas, rambatan, pencegah hapus). Bug yang
  ditemukan uji: baris cache ditambal sebelum nama lama dibandingkan, sehingga ganti nama tak terdeteksi; diperbaiki dengan salinan.
* **sinkron.js (baru)** — rambatan nama mapel/guru, pencegah hapus data yang masih dipakai, pencegah nama mapel kembar, jurnal
  tugas tertunda (`pengaturan/utama.sinkronTertunda`) agar kegagalan sebagian bisa dilanjutkan, serta pemeriksa & penyelaras relasi.
* **helper.js** — `rambatSiswa` ditulis ulang: nama dirambatkan; **kelas pada catatan lama TIDAK lagi ditimpa** (sebelumnya semua riwayat
  berpindah kelas sehingga guru kehilangan nilai kelasnya dan Rules yang mengikat kelas+guru terputus); relasi aktif (binaan, akun orang tua) ikut pindah.
  Pemanggilan ganda dari `Page()` dihapus (kini otomatis dari `DB.update`).
* **util.js / rapor.js / laporan(ADMIN,GURU) / laporan-umum.js** — pencocokan catatan↔siswa lewat satu fungsi `samaSiswa` (NIS; nama hanya
  untuk data lama tanpa NIS). Dulu lewat nama, sehingga dua siswa sekelas bernama sama tercampur dan ganti nama memutus catatan.
* **import-siswa.js** — impor yang mengubah nama/kelas ikut merambat dan mencatat riwayat kelas.
* **data-master.js** — hapus kelas diperiksa terhadap seluruh pemakaian, bukan hanya jumlah siswa.
* **pengaturan.js (Pemeliharaan Data)** — kartu "Periksa & selaraskan relasi" (periksa, lengkapi ID, samakan nama mapel dengan master
  berdasarkan ID, lanjutkan sinkronisasi tertunda; wajib cadangan ≤ 1 jam).
* **penilaian.js** — konfigurasi kolom di localStorage dikunci `mapelId` (kunci lama tetap dibaca).
* **dashboard.js** — banner bila ada sinkronisasi tertunda.

## 4. Hasil audit (poin 6)
| Temuan | Status |
|---|---|
| Nama mapel/guru dipakai sebagai kunci tanpa ID; ganti nama membuat catatan yatim | Diperbaiki (ID + rambatan) |
| `rambatSiswa` menimpa kelas pada seluruh riwayat | Diperbaiki |
| Pencocokan siswa lewat nama | Diperbaiki (`samaSiswa`) |
| Data Guru: ganti nama hanya mengubah `sagu_guru`, tidak akun/penugasan/jadwal | Diperbaiki |
| Hapus master yang masih dipakai tidak dicegah | Diperbaiki (mapel, guru, siswa, kelas) |
| Nama mapel kembar bisa dibuat | Dicegah |
| Cache tak diinvalidasi | Sudah otomatis (putaran 1); semua rambatan melewati kait yang sama |
| localStorage sebagai sumber data | Tidak ada: hanya preferensi tampilan (tema, tahun/semester pilihan, ringkasan sekolah di halaman masuk, pengingat cadangan, penjaga tugas harian) dan konfigurasi kolom Penilaian (preferensi, dibentuk ulang dari Firestore) |
| Nama field tidak konsisten | Tidak ada (`kelas`,`mapel`,`guru`,`guruId`,`nis`,`nama` seragam; varian hanya variabel lokal) |
| Koleksi untuk data yang sama berbeda | Tidak ditemukan (presensi guru tidak ada di aplikasi) |

## 5. Pemeriksaan sintaks
41 berkas JS: 0 gagal parse. ESLint `no-undef` per berkas dan bentrok deklarasi global per halaman & per peran: 0 masalah.
(Rujukan lintas-berkas yang dijaga `typeof`, mis. `Sinkron` di halaman Guru, sengaja dipertahankan dan terbukti aman oleh uji pemuatan 73 halaman.)

## 6. Hasil pengujian sinkronisasi (`cd uji && npm install && npm test`)
Seluruhnya lulus: 73 halaman tanpa galat · 31 uji cache · 8 uji CRUD UI · 7 uji tabel besar · 17 uji periode · **50 uji sinkronisasi**.
Tampilan 320/375/1280 px: 0 meluber, 0 galat JS.

| Skenario | Hasil terukur |
|---|---|
| 1. Ubah nama mapel | 411 catatan di 11 koleksi + penugasan + jadwal + draf + KKTP (kunci dokumen pindah, nilai KKTP tetap) + `mapelAkses` akun guru berganti nama; `infoMapel` (rekap) memakai nama baru; **rapor terbit tidak diubah**; jurnal tertunda kosong |
| 2. Ubah nama guru | akun, penugasan, jadwal, draf, presensi, nilai, jurnal, catatan, piket, nama wali kelas; profil guru (muat segar) memakai nama baru |
| 3. Ubah nama siswa | presensi/nilai/catatan/pelanggaran, binaan, akun orang tua; kelas catatan tidak berubah; rapor terbit tidak berubah |
| 4. Pindah VII A → VII B | siswa kini VII B (`kelasId` ikut), `riwayatKelas` mencatat VII A + periode; **nilai/presensi lama tetap VII A (jumlah sama)**; binaan & akun orang tua pindah; daftar aktif benar; pindah balik menambah riwayat |
| 5. Cache | setelah ubah, pindah halaman (tanpa muat ulang) dan muat penuh dengan cache sesi menampilkan nama baru; guru yang memuat segar memakai nama/mapel baru |
| Pengaman | nama mapel kembar ditolak (ubah & tambah); hapus mapel/guru/siswa yang dipakai ditolak dengan daftar pemakai; yang tidak dipakai boleh dihapus |
| Kegagalan sebagian | dokumen yang ditolak Rules dilaporkan, nama master tetap tersimpan, tugas masuk jurnal tertunda, dokumen lain tetap tersinkron, "Lanjutkan" menuntaskan |
| Migrasi | ID dilengkapi, nama diselaraskan dengan master (ID menang), nama tanpa master (yatim) dilaporkan dan tidak diubah, idempoten |

## 7. Migrasi data Firestore lama
Tidak ada migrasi wajib agar aplikasi berjalan: catatan lama tanpa ID tetap bekerja (nama masih disalin dan disinkronkan, rambatan mencari
lewat nama DAN ID). Migrasi hanya meningkatkan ketepatan. Urutan:
1. Admin > Pemeliharaan Data > **Unduh cadangan**.
2. **Periksa saja**: lihat jumlah catatan "perlu ID", dan daftar nama kelas/mapel pada catatan yang tidak ada di master (yatim).
3. Bila ada yatim: betulkan ejaan di master atau di data (alat tidak menebak). Nama master kembar (kelas/mapel) juga dilaporkan; satukan.
4. **Lengkapi ID & selaraskan** (hanya menulis field `kelasId`/`mapelId` dan menyamakan nama mapel dengan master). Aman diulang.
5. Bila sebelumnya ada mapel yang pernah diganti nama sebelum alat ini ada, catatan lamanya muncul sebagai "yatim" mapel (nama lama): ganti nama master
   sementara ke nama lama lalu ke nama baru (rambatan akan menyatukan), atau betulkan via Firebase Console.

## 8. Belum bisa diuji (butuh Firebase asli)
* **Security Rules** sungguhan (uji memakai tiruan yang hanya mencerminkan dua aturan: nilai 0–100 dan status presensi). Rules
  `snilaiOk/spresOk` berlaku untuk admin juga: dokumen lama yang melanggarnya ditolak saat rambatan; alat melaporkannya (koleksi/id/isi).
* Kecepatan & biaya pada volume data nyata; indeks (tidak ada kueri baru yang butuh indeks gabungan: hanya kesamaan).
* Perilaku dua admin yang mengubah master bersamaan (tidak ada transaksi lintas koleksi; rambatan idempoten dan bisa diulang).
* Tab guru yang terbuka sebelum perubahan masih memakai profil lama sampai masa berlaku cache habis (5 menit) atau F5.

## 9. Petunjuk penerapan aman
1. Cadangkan data dan salin `firestore.rules` Anda sekarang (kontrol versi).
2. Deploy zip ini ke lingkungan **uji/staging** dahulu bila ada; jalankan `uji` bila mengubah kode.
3. Publikasikan `firestore.rules` terbaru (empat koleksi tambahan dari putaran 2 diperlukan).
4. Lakukan langkah migrasi (bagian 7) di luar jam sekolah.
5. Uji manual di data nyata: ganti nama SATU mapel yang jarang dipakai, cek penugasan/jadwal/nilai, lalu kembalikan nama; pindahkan satu siswa uji.
6. Bila ada keanehan: berkas lama tetap bisa dipakai kembali (tidak ada perubahan struktur yang merusak; field baru hanya tambahan).

## 10. Tidak dikerjakan
* Menulis ulang seluruh tampilan agar membaca nama dari master (lihat bagian 1).
* Master "tahun pelajaran" terpisah (`tahunPelajaranId`): `ta`+`sem` sudah bertindak sebagai kunci tetap dan filter periode di server sudah ada.
* Transaksi Firestore lintas koleksi: batas 500 operasi dan sifat rambatan yang idempoten + jurnal tertunda dinilai lebih aman untuk volume data sekolah.
