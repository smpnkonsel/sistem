# CATATAN REVISI — penyatuan, perbaikan galat, optimasi Firestore

Semua angka di bawah diukur dengan harness uji (Firestore palsu di memori + jsdom) memuat seluruh halaman setiap peran
dengan data contoh (132 siswa, 6 kelas, 220 presensi, 176 nilai). Angka nyata di produksi akan lebih besar
sebanding dengan jumlah data, tetapi POLA penghematannya sama.

## A. Galat yang diperbaiki
| # | Masalah (versi sebelumnya) | Perbaikan |
|---|---|---|
| 1 | `mapel.html` memuat `data-master.js` dua kali → SyntaxError "Identifier 'DMC' has already been declared" | Skrip ganda dihapus di semua halaman |
| 2 | Navigasi menu (tanpa muat ulang): pada klik menu PERTAMA dari dashboard, semua skrip inti dimuat ulang → galat "already declared" (properti `.src` skrip lama ikut berubah setelah `pushState`) | `pindah()` memakai daftar URL absolut yang dihitung sebelum URL berubah |
| 3 | `sidebar.js`: pendengar klik baru dipasang DI DALAM pendengar klik dan memakai variabel `s` yang tidak ada → galat tiap klik + pendengar menumpuk | Satu pendengar terdelegasi; menu HP menutup sendiri |
| 4 | `Boot()` menambah listener `onAuthStateChanged` baru di setiap pindah halaman | Satu listener seumur tab |
| 5 | `SCOPE` (wali/binaan/anak) tidak direset: setelah membuka Wali Kelas, halaman guru lain membaca data seluruh kelas | `SCOPE='own'` direset di awal tiap halaman |
| 6 | `pembinaan.js`: `app()` tidak ada → banner "Melewati batas poin" tidak pernah tampil | Memakai `AKTIF.batasPoin` (Pengaturan Aplikasi) |
| 7 | `penilaian.js` `GN_dataKop`: membaca koleksi `wkprofil` yang tidak ada + `wkp()` tidak ada → **kop laporan Legal selalu kosong** | Kop diambil dari Profil Sekolah (sudah di memori, 0 read) |
| 8 | Halaman Pembinaan memuat `pembelajaran.css` (salah) | Memuat `pembinaan.css` |
| 9 | Presensi: kalender libur dikunci selamanya selama tab terbuka | Dibaca lewat cache ber-TTL |

## B. JS ganda yang disatukan
| Sebelum | Sesudah |
|---|---|
| 4 salinan cache ADMIN (`AdmCache`/`DMC`/`KMC`/`LPC`) + `FC` (monitoring & pengaturan) + cache lokal `susun-jadwal` + 3 salinan GURU (`GP_CACHE`/`GN_CACHE`/`GK_CACHE`) | **Satu** modul `assets/js/cache.js` (`Memo`). Nama lama `AdmCache`/`FC` tetap berfungsi sebagai alias |
| 9 helper identik di `import-guru/mapel/siswa.js` (toast, konfirmasi, muat SheetJS, parseCsv, bacaTabel, pemetaan kolom, normHp, observer toolbar) | `ADMIN/js/import-umum.js` |
| `jalankanBatch` (akademik.js) = `batch` (tugas-jurnal.js) | `jalankanBatch` di helper.js |
| `mapelKelas` (penilaian), `kelasMapel` (presensi), `mapelDariKelas` (pembelajaran & pembinaan), `opt`, `urutTk`, `dasarGuru` | satu salinan di util.js |
| Pembacaan `jadwal`/`kalender` mentah di tugas-jurnal, `siswa` mentah di Data Kelas, `mapel` mentah di impor mapel | `DB.list` (satu cache) |

Hasil pemeriksaan otomatis: 0 bentrok deklarasi global per halaman dan per peran, 0 referensi tak terdefinisi (ESLint `no-undef`), 0 galat saat 73 halaman dimuat penuh, 0 galat pada penelusuran seluruh menu (mode SPA) untuk Admin, Guru, dan Orang Tua.

## C. Audit Firestore (sesuai INSTRUKSI_FIRESTORE.md)
1. **Pemanggilan**: tidak ada `onSnapshot` di seluruh kode (tidak ada listener ganda). Semua `get()` koleksi kini lewat `DB.list`/`getDok`/`Memo`; sisanya kueri khusus (per-NIS, per-kelas RCHK, rapor, arsip surat `limit(60)`).
2. **Pembacaan berulang yang ditemukan & dihilangkan**
   * Profil + hak akses (users, penugasan ×N, kelas ×2) dibaca ulang di SETIAP pindah halaman → kini sekali per 5 menit.
   * `sekolah/profil`, `pengaturan/utama` (dibaca 2× per halaman), `sekolah/publik` → cache 10 menit.
   * Dashboard admin: `sinkronKelas` + `syncAkses` membaca seluruh siswa, kelas, users, penugasan di tiap kunjungan → cache (0 read bila tidak berubah).
   * RCHK dibaca ulang tiap ganti kelas/bulan/tampilan → cache 3 menit.
   * Setelah setiap Tambah/Ubah/Hapus, tabel membaca ulang seluruh koleksi → cache ditambal lokal (terukur: Tambah+Ubah+Hapus siswa = **0 read** ekstra; sebelumnya 931 read pada data contoh).
   * `DB.update/remove` membaca dokumen dulu untuk cek izin (1 read) → memakai baris di cache.
3. **Writes**: `DB.update` dilewati bila tidak ada kolom yang berubah. Impor Excel sudah hanya menulis yang berubah (dipertahankan).
4. **Keakuratan**: setiap penulisan (di halaman mana pun, termasuk batch) otomatis membuat cache koleksi itu kedaluwarsa (kait di firebase-config.js); permintaan yang sedang berjalan saat ada penulisan ditandai basi; F5 dan Keluar menghapus cache sessionStorage; TTL: master/kalender/jadwal 10 mnt, penugasan/users 5 mnt, data input guru 5 mnt, cakupan lintas-guru (wali/binaan/anak) 90 dtk, admin lintas-guru 3 mnt. Leger Nilai tetap membaca segar sekali per kunjungan (keputusan naik/tidak naik). Tombol Muat ulang memaksa baca ulang.
5. **Keamanan**: sandi awal guru, akun, pesan, surat tidak pernah disalin ke sessionStorage (hanya memori). Security Rules tidak diubah. Struktur koleksi tidak diubah.

## D. Perkiraan penghematan (terukur pada data contoh, satu sesi menelusuri semua menu)
| Peran | Reads sebelum | Reads sesudah | Hemat |
|---|---|---|---|
| Admin (27 halaman) | 3.257 | 739 | ~77% |
| Guru (38 halaman) | 4.373 | 1.053 | ~76% |
| Orang tua (5 halaman) | 89 | 49 | ~45% |
| Muat penuh kedua (F5 tidak dihitung) dengan sessionStorage terisi | ratusan | ±6 | — |

Penghematan terbesar muncul pada pemakaian berulang (berpindah antar menu, Tambah/Ubah/Hapus berturut-turut). Kunjungan pertama ke dashboard yang memuat banyak data tetap membaca data itu sekali.

## E. Catatan yang perlu Anda ketahui
* Kotak "Ingat saya di perangkat ini" di halaman masuk belum terhubung ke apa pun (sesi selalu per tab). Tidak saya ubah karena akan mengubah perilaku login; jika ingin, cukup teruskan parameter ke `masuk()` dan pilih `Persistence.LOCAL`.
* Perubahan data oleh pengguna LAIN baru terlihat setelah TTL habis atau setelah Muat ulang / F5.
* Cache pusat butuh berkas baru `assets/js/cache.js` (sudah ditambahkan ke semua halaman) dan `ADMIN/js/import-umum.js`.

---
# PUTARAN KEDUA — kekurangan yang diperbaiki

## Diperbaiki dan terbukti
| Temuan | Perbaikan | Bukti |
|---|---|---|
| **Rules**: `evaluasi`, `piket`, `jadwal_draf`, `jurnal_tugas` dipakai kode tetapi tidak ada di `firestore.rules` → "permission denied" | Aturan ditambahkan (hanya 3 baris + 4 penambahan nama pada daftar yang ada, mengikuti pola berkas) | Diff Rules ditinjau; **belum diuji di Emulator** (lihat bawah) |
| **Cadangan JSON tidak lengkap** (4 koleksi di atas tidak ikut) | Daftar cadangan dilengkapi | — |
| Tidak ada cadangan terjadwal (butuh server) | Pengingat di dashboard admin bila cadangan > 30 hari / belum pernah | — |
| "Ingat saya" tidak berfungsi | Dicentang = `LOCAL`, tidak dicentang = `SESSION` | Kode; perilaku login nyata perlu dicoba |
| Tabel ribuan baris membekukan browser | `Page()` menggambar 200 baris + "Tampilkan lebih banyak"; pencarian & Cetak tetap memakai semua data | Uji `cap` (452 baris) |
| Pola "aplikasi Firebase sekunder" tersalin di `buatAkun` & `buatAkunOrtu` | Pembantu `denganAppSekunder` | Uji: akun dibuat, admin tetap masuk sebagai dirinya |
| Layar 320px: Kalender Akademik meluber | CSS | Chromium sungguhan, 73 halaman × 320/375/1280 px: 0 meluber, 0 galat JS |
| 14 isian tanpa label (Piket, Mata Pelajaran guru) | `aria-label` | Pemeriksaan otomatis: 0 tanpa label |
| Proyek tanpa tes otomatis | Folder `uji/` (`npm install && npm test`), plus `layar.js` untuk tampilan | 73 halaman, 31 uji unit, 8 uji UI, 7 uji tabel besar |

## Dinilai bukan kekurangan setelah diperiksa
* **Sandi awal guru**: `sagu_guru` hanya bisa dibaca admin oleh Rules dan field `sandi` dikosongkan saat guru mengganti sandi. Risikonya lebih kecil dari dugaan awal.
* **`buatAkun` ×2 dan `olahBaris` ×3**: fungsi berbeda yang kebetulan senama / aturan khusus tiap entitas; menyatukannya justru berisiko.

## SENGAJA TIDAK dikerjakan (perlu keputusan atau lingkungan yang saya tidak punya)
1. **Uji Rules di Firebase Emulator**: butuh Java + unduhan emulator yang tidak tersedia di lingkungan saya. Sebelum dipakai: salin `firestore.rules` ke Firebase Console > Rules > *Rules Playground*, atau jalankan Emulator di komputer Anda.
2. **Dokumen agregat / pagination server untuk dashboard & leger**: mengubah struktur data dan hasil perhitungan naik/tidak naik; tidak bisa saya verifikasi terhadap data asli Anda. Langkah aman yang saya sarankan, bila ingin: (a) alat admin "beri tag periode" pada dokumen lama tanpa `ta`, lalu (b) filter `ta` di sisi server. Keduanya menulis ke semua dokumen lama, jadi butuh persetujuan dan cadangan dulu.
3. **Mode offline / PWA**: service worker pada aplikasi yang sering diperbarui berisiko menyajikan berkas lama; sebaiknya dirancang terpisah.
4. **Log aktivitas guru**: sengaja sudah dihapus pada versi Anda; mengaktifkan lagi menambah satu write per aksi.
5. **Memecah berkas besar / modul ES**: perubahan besar tanpa manfaat langsung; tes di `uji/` kini bisa menjadi jaring pengaman bila ingin dilakukan bertahap.

---
# PUTARAN KETIGA — filter periode di server (kekurangan nomor 2)

## Masalah
Data akademik dibaca SEMUA tahun lalu disaring di browser (`DB.inPeriode`). Biaya baca naik terus setiap tahun
walau pengguna hanya melihat tahun berjalan.

## Solusi (aman secara bawaan: MATI sampai admin menjalankannya)
1. **Pemeliharaan Data > "Tandai periode pada data lama"** (admin): dokumen tanpa `ta` diberi `ta/sem` periode yang sedang aktif,
   persis seperti cara aplikasi memperlakukannya selama ini (hasil tampilan tidak berubah).
2. Bila verifikasi menunjukkan **0 dokumen tersisa**, penanda `pengaturan/utama.periodeTerTag = true` disimpan dan
   `DB.list` menambahkan `where ta == ... and sem == ...` pada kueri (hanya kesamaan, jadi tanpa indeks gabungan baru).
3. Tombol **"Matikan filter"** mengembalikan perilaku semula kapan saja.

Berlaku untuk 10 koleksi yang semua jalur tulisnya terbukti membawa `ta+sem`: presensi, nilai, pelanggaran, catatan, remedial,
pengayaan, pesan, materi, tp, evaluasi. `jurnal`, `piket`, `jurnal_tugas` SENGAJA tidak termasuk (ditulis admin tanpa `ta`).

## Pengaman
* Wajib ada cadangan yang diunduh ≤ 1 jam sebelumnya (alat menolak jika tidak).
* "Periksa saja" hanya membaca. Hanya dokumen TANPA `ta` yang ditulis; dokumen bertanda tidak disentuh.
* Aturan Rules (`snilaiOk`, `spresOk`) mengharuskan nilai angka 0-100 dan status presensi Hadir/Izin/Sakit/Alpa BAHKAN untuk admin.
  Dokumen lama yang melanggarnya akan ditolak saat ditandai. Alat mencoba dokumen satu per satu, melaporkan koleksi/id/isi yang
  bermasalah, dan TIDAK menyalakan filter selama masih ada dokumen tanpa periode (supaya tidak ada data yang "hilang").
* Idempotent: aman dijalankan ulang.

## Bukti (uji `periode`, 17 pemeriksaan)
Hasil daftar nilai/presensi periode aktif IDENTIK sebelum dan sesudah; dokumen tahun lalu tidak lagi dibaca; memilih periode lain
hanya menampilkan data periode itu; guru melihat data yang sama; menjalankan ulang tidak menulis ulang dokumen; mematikan filter
mengembalikan hasil yang sama; dokumen yang ditolak Rules dilaporkan dan filter tertahan.

## Perkiraan penghematan
Hemat = bagian data tahun-tahun lalu pada koleksi di atas. Contoh: 1 tahun berjalan + 2 tahun lama => sekitar 2/3 reads
koleksi itu hilang pada setiap pemuatan dashboard/leger/rekap; makin lama sekolah memakai aplikasi, makin besar hematnya.
(Pada data uji kecil: 221 dokumen nilai terbaca -> 181.)

## Tidak dikerjakan: dokumen agregat
Setelah filter periode, yang dibaca hanyalah data SATU semester. Agregat (ringkasan per kelas/bulan) baru berguna bila satu
semester pun sudah terlalu besar, dan menambah risiko selisih angka (leger naik/tidak naik) yang tidak bisa saya cocokkan
dengan data asli Anda. Bila kelak diperlukan, kerjakan setelah filter ini berjalan stabil.

## Cara menjalankan (urutan)
1. Deploy zip ini dan pastikan `firestore.rules` terbaru sudah dipublikasikan.
2. Admin: Pemeliharaan Data > **Unduh cadangan** (simpan berkasnya).
3. Admin: **Periksa saja** (lihat jumlah "tanpa periode"; bacaan sekali).
4. Admin: **Tandai & aktifkan filter periode**. Jika ada dokumen ditolak, betulkan datanya lalu ulangi.
5. Coba beberapa halaman (rekap presensi, nilai, leger) dan bandingkan dengan sebelumnya. Bila ada yang janggal: **Matikan filter**.


## Tahap 3 — Ujian Online
- Ditambahkan modul guru buat/daftar/hasil ujian dan modul siswa daftar/kerjakan/hasil.
- Pertanyaan publik dipisah dari kunci privat pada subkoleksi Firestore.
- Tambahkan menu ujian untuk guru dan siswa.
- Rules khusus ujian ditambahkan; wajib diuji pada Firebase Emulator sebelum produksi.

## Tahap 4 — Penugasan Online
- Menambahkan menu guru Penugasan Online: Buat Tugas dan Daftar Tugas.
- Guru dapat membuat draf, menerbitkan, menutup tugas, melihat pengumpulan, memberi nilai, dan menulis umpan balik.
- Halaman Tugas Siswa kini menampilkan tugas terbit untuk kelas siswa, menerima jawaban teks dan/atau tautan berkas, serta menampilkan nilai dan umpan balik.
- Menambahkan koleksi `sagu_tugas_online` dan subkoleksi `pengumpulan` beserta aturan akses Firestore berbasis guru pemilik, kelas, dan NIS.
- Upload file langsung dan integrasi nilai otomatis ke `sagu_nilai` belum termasuk tahap ini.

## Tahap 5 — Integrasi Nilai Akademik
- Nilai tugas online dikirim ke `sagu_nilai` sebagai Formatif (TG Online - judul tugas), skala 0–100.
- Nilai ujian online dikirim ke `sagu_nilai` sebagai Sumatif (UH Online - judul ujian), skala 0–100.
- ID dokumen stabil mencegah duplikasi saat koreksi disimpan ulang.
- Halaman Nilai Saya siswa menampilkan nilai pada periode aktif; akses rules dibatasi berdasarkan NIS.
- Panduan: `PANDUAN_INTEGRASI_NILAI.md`.

## Tahap 5 — Integrasi Nilai Akademik
- Menambahkan `assets/js/nilai-online.js` sebagai penghubung nilai dari tugas dan ujian online ke koleksi `sagu_nilai`.
- Hook penilaian pada modul tugas/ujian memanggil helper tersebut setelah guru menyimpan nilai.
- Nilai tugas dipetakan sebagai Formatif; nilai ujian dipetakan sebagai Sumatif.
- Halaman Nilai Saya siswa sudah tersedia dan menampilkan data dari `sagu_nilai` sesuai NIS serta periode aktif.
- Lihat `PANDUAN_INTEGRASI_NILAI.md` untuk aturan normalisasi dan batasan bobot.

## Tahap 6 — Rapor Digital
- Ditambahkan halaman rapor digital untuk siswa dan orang tua/wali murid.
- Hanya rapor berstatus `terbit` yang ditampilkan; periode dapat dipilih.
- Ditambahkan fungsi cetak / simpan PDF melalui fitur cetak browser.
- Menu Rapor Digital ditambahkan untuk peran siswa dan wali murid.
- Firestore Rules `sagu_rapor` diperluas agar siswa dapat membaca rapor miliknya yang sudah terbit. Akses orang tua tetap dibatasi dengan `anakNis`.
- Alur penyusunan, pemeriksaan, dan penerbitan rapor yang sudah ada dipertahankan.

## Tahap 7 — Dashboard Analitik Sekolah
- Menambahkan halaman ADMIN/laporan/analitik.html, ADMIN/js/analitik.js, dan ADMIN/css/analitik.css.
- Menambahkan menu Dashboard Analitik untuk Admin Sekolah.
- Menyediakan KPI siswa/kelas/kehadiran/nilai/tugas/ujian/rapor, grafik, tabel monitoring per kelas, filter kelas, muat ulang, dan cetak.
- Firestore Rules: admin dapat membaca subkoleksi pengumpulan tugas dan jawaban ujian untuk agregasi statistik; tidak ada hak tulis tambahan.
- Panduan penggunaan dan definisi perhitungan ada di PANDUAN_ANALITIK_SEKOLAH.md.

## Tahap 8 — Manajemen Sekolah dan Monitoring Guru
- Menambahkan halaman Admin > Monitoring > Monitoring Guru.
- Menampilkan jumlah akun guru, penugasan, jurnal, tugas online, ujian online, dan presensi guru.
- Menambahkan pencatatan presensi guru manual oleh admin (Hadir/Izin/Sakit/Alpa) dan riwayat dengan filter tanggal.
- Menggunakan koleksi `sagu_presensiguru` yang pada aturan Firestore tahap ini dibatasi untuk admin.
- Presensi manual tidak mengklaim sebagai GPS atau absensi otomatis.
- Panduan: `PANDUAN_MONITORING_GURU.md`.
