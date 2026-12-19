# Riwayat Perubahan SAKTI

Gabungan seluruh laporan tahap dan catatan revisi (sebelumnya 14 berkas terpisah). Isi asli tidak diubah.

## Daftar isi

- Laporan Audit Profesional Tahap 8
- Laporan Integrasi Nilai Tahap Lanjut
- Laporan Optimasi Firestore Tahap 9
- Laporan Perbaikan
- Laporan Sinkronisasi
- Laporan Spa Partial Rendering Tahap 10
- Laporan Tahap 1 Guru Umum
- Laporan Tahap 2 Siswa Umum
- Laporan Tahap 3 Profil Sinkron
- Laporan Tahap 4 Koreksi Nis
- Laporan Tahap 5 Firestore Rules
- Laporan Tahap 6 Cache Uji
- Laporan Ui Global Tahap 11
- Catatan Revisi


---

<!-- sumber: LAPORAN_AUDIT_PROFESIONAL_TAHAP_8.md -->

# LAPORAN AUDIT PROFESIONAL SAGU / ADM GURU — TAHAP 8

Tanggal pemeriksaan: 17 Desember 2026  
Sumber: `SAGU-pengembangan-tahap-8.zip` yang diunggah pada percakapan ini.  
Metode: inventaris arsip, pemeriksaan statis seluruh JavaScript, pemeriksaan referensi lokal HTML, penelusuran alur nilai online, pemeriksaan struktur Firebase/Firestore Rules, serta evaluasi ketersediaan test harness.

## 1. Ringkasan eksekutif

Arsip berisi 221 file: 99 HTML, 72 JavaScript, 26 CSS, dan 2 JSON (serta dokumen panduan, rules, dan skrip pengujian). Pemeriksaan sintaks Node.js pada 72 file JavaScript berhasil. Pemeriksaan referensi `src`/`href` lokal pada 99 halaman menemukan tiga referensi bermasalah sebelum perbaikan? **Dua halaman nilai online dan satu halaman rapor orang tua** menggunakan referensi file yang salah/tidak sesuai kontrak modul. Setelah perbaikan, pemeriksaan ulang menemukan 0 referensi lokal yang hilang.

Pemeriksaan ini belum dapat disebut audit produksi 100%: test suite berbasis jsdom tidak dapat dijalankan karena dependensi `jsdom` belum tersedia dan pemasangan npm mengalami timeout; Firebase CLI/Emulator tidak tersedia sehingga Rules belum dapat diuji terhadap emulator. Tidak ada koneksi ke proyek Firebase produksi, tidak ada data produksi yang dibaca/diubah, dan tidak ada Rules yang dipublikasikan.

## 2. Temuan sebelum perbaikan

### TINGGI — API jembatan nilai online tidak cocok dengan halaman hasil

- File: `GURU/tugas/hasil-tugas.html`
- Bagian: pemuatan `nilai-online.js`
- Masalah: halaman memuat `assets/js/nilai-online.js`, yaitu versi lama yang hanya menyediakan `simpan`; halaman `tugas-online.js` memerlukan API `opsi`, `bolehPakai`, `pasang`, dan `simpan`.
- Penyebab: halaman hasil masih menunjuk ke berkas bridge lama, sedangkan implementasi lengkap berada di `GURU/js/nilai-online.js`.
- Dampak: pemanggilan `SAGUNilaiOnline.opsi(...)` dapat menghasilkan `TypeError: SAGUNilaiOnline.opsi is not a function`; panel pemetaan nilai online juga tidak mempunyai kontrak fungsi yang diperlukan.
- Perbaikan: referensi halaman diarahkan ke `../js/nilai-online.js`, tanpa membuat bridge baru.
- Status: DIPERBAIKI; referensi dan API diperiksa secara statis.

### TINGGI — API jembatan nilai ujian online tidak cocok dengan halaman hasil

- File: `GURU/ujian/hasil-ujian.html`
- Bagian: pemuatan `nilai-online.js`
- Masalah/penyebab: sama dengan temuan di halaman hasil tugas; halaman memuat bridge lama yang tidak menyediakan `opsi`, `bolehPakai`, dan `pasang`.
- Dampak: halaman hasil ujian dapat gagal saat membangun pilihan kolom nilai atau panel kirim nilai.
- Perbaikan: referensi diarahkan ke `../js/nilai-online.js` yang merupakan modul lengkap dan juga digunakan halaman buat tugas/ujian.
- Status: DIPERBAIKI; referensi dan API diperiksa secara statis.

### TINGGI — Modul Rapor Digital Orang Tua tidak ditemukan pada URL yang dipanggil

- File: `ORANGTUA/akademik/rapor.html`
- Bagian: pemuatan `rapor-digital.js`
- Masalah: halaman memanggil `../js/rapor-digital.js`, sedangkan modul bersama yang ada berada di `SISWA/js/rapor-digital.js`.
- Penyebab: jalur relatif mengarah ke `ORANGTUA/js/rapor-digital.js`, file tersebut tidak ada.
- Dampak: `SAGURaporDigital.orangtua()` tidak tersedia saat `Boot()` menjalankan halaman.
- Perbaikan: referensi diarahkan ke `../../SISWA/js/rapor-digital.js`; modul rapor tetap satu, tidak diduplikasi.
- Status: DIPERBAIKI; referensi lokal diperiksa.

## 3. Pemeriksaan tingkat proyek

| Area | Hasil | Catatan |
|---|---|---|
| Struktur arsip | Diperiksa | 221 file terinventarisasi |
| Sintaks JavaScript | Lulus statis | 72/72 lolos `node --check` |
| Referensi lokal HTML | Lulus setelah perbaikan | 99 halaman; 0 referensi lokal hilang |
| Kontrak bridge nilai online | Lulus statis setelah perbaikan | 4 halaman tugas/ujian memakai bridge canonical; API `opsi`, `simpanSemua`, `bolehPakai`, `pasang` tersedia |
| Integrasi Firebase | Ditinjau statis | Firebase compat; konfigurasi utama berada di `assets/js/firebase-config.js` |
| Cache dan DB | Ditinjau statis | Ada `Memo`, `DB.list/add/update/remove`, relasi `Rel`, dan kait invalidasi cache |
| Firestore Rules | Ditinjau statis, belum tervalidasi emulator | Tidak ada Firebase CLI/Emulator dalam lingkungan pemeriksaan |
| UI desktop/HP | Belum diuji browser nyata | Pemeriksaan statis tidak membuktikan responsivitas visual |
| Runtime dan alur end-to-end | Belum lulus/belum dijalankan | `jsdom` tidak tersedia; instalasi npm timeout |

## 4. Risiko keamanan yang perlu ditangani sebelum produksi

### KRITIS — Dokumen indeks KK dapat dibaca oleh semua pengguna yang sudah login

- File: `firestore.rules`, baris 49–52.
- Aturan saat ini: `allow get: if sok();` pada `/sagu_kk/{nokk}`.
- Penyebab: alur pendaftaran orang tua membaca dokumen KK dari browser, sehingga aturan mengizinkan setiap pengguna terautentikasi melakukan `get` terhadap dokumen KK mana pun jika mengetahui ID dokumennya.
- Dampak: isi dokumen indeks KK (termasuk pemetaan NIS/nama anak yang disimpan di dalamnya) berpotensi terbaca oleh akun login lain yang mengetahui nomor KK. `allow list: if false` mencegah daftar koleksi, tetapi tidak membatasi `get` per dokumen.
- Status: BELUM DIPERBAIKI. Mengubah aturan langsung menjadi admin-only akan memutus pendaftaran mandiri yang sekarang membaca indeks KK dari browser. Perlu desain ulang alur verifikasi yang tidak mengembalikan data indeks lengkap ke klien. Tidak dibuat aturan sementara yang melonggarkan akses.

## 5. Optimalisasi dan sinkronisasi — catatan lanjutan

- Pola pusat `DB` dan `Memo` sudah tersedia dan sebaiknya dipertahankan sebagai jalur standar.
- Ditemukan pembacaan Firestore langsung di beberapa modul yang tidak melalui `DB.list`, antara lain autentikasi, halaman siswa, halaman orang tua, rapor, tugas/ujian online, laporan/analitik admin, sinkronisasi master, dan pemeliharaan. Tidak semua pembacaan langsung merupakan bug; beberapa merupakan query khusus atau operasi migrasi. Masing-masing perlu diuji cache, scope, periode, dan hak akses sebelum dipindahkan.
- Modul `GURU/js/nilai-online.js` adalah bridge canonical yang menyediakan pemetaan ke `sagu_nilai`; `assets/js/nilai-online.js` merupakan implementasi lama. File lama dipertahankan agar tidak menghapus artefak proyek, tetapi halaman aktif hasil tugas/ujian sudah diarahkan ke implementasi canonical.
- Data penilaian akademik menggunakan koleksi `sagu_nilai` dan format kolom Formatif/LM-TG, Sumatif/UH, STS, SAS, dan Praktik. Pemetaan dari tugas/ujian online perlu diuji runtime dengan akun guru dan data nyata di emulator sebelum dinyatakan sepenuhnya sinkron.
- Pengaturan periode memanfaatkan `ta` dan `sem`; migrasi/penandaan data lama tetap berisiko bila riwayat periode dokumen tanpa tag tidak diketahui. Jangan jalankan penandaan massal tanpa backup dan pemeriksaan sampel data.

## 6. Hasil pengujian yang benar-benar dijalankan

1. Ekstraksi ZIP berhasil.
2. Inventarisasi: 221 file, termasuk 99 HTML, 72 JS, 26 CSS, 2 JSON.
3. `node --check` untuk semua 72 file JS: berhasil.
4. Pemeriksaan referensi lokal `src`/`href`: sebelum perbaikan ada 3 halaman yang perlu koreksi (dua referensi bridge nilai yang salah secara kontrak dan satu referensi rapor yang tidak ada); sesudah perbaikan: 0 referensi lokal hilang.
5. Pemeriksaan kontrak statis bridge: enam halaman yang relevan (buat/hasil tugas, buat/hasil ujian, rapor siswa, rapor orang tua) mengarah ke modul yang tersedia; API bridge canonical terdeteksi.
6. `npm install` pada folder `uji/` mengalami timeout; `jsdom` tidak tersedia. Karena itu `npm test` tidak dijalankan.
7. Firebase CLI/Emulator tidak tersedia. Firestore Rules belum diuji dengan emulator dan tidak dipublikasikan.

## 7. Daftar perbaikan dalam ZIP

- `GURU/tugas/hasil-tugas.html`: gunakan `GURU/js/nilai-online.js`.
- `GURU/ujian/hasil-ujian.html`: gunakan `GURU/js/nilai-online.js`.
- `ORANGTUA/akademik/rapor.html`: gunakan modul bersama `SISWA/js/rapor-digital.js`.
- `LAPORAN_AUDIT_PROFESIONAL_TAHAP_8.md`: laporan audit ini.

Tidak ada koleksi, ID dokumen, konfigurasi Firebase, data, atau Firestore Rules yang diubah.

## 8. Petunjuk pembaruan hosting

Unggah ulang tiga file HTML yang diperbaiki beserta laporan audit, atau unggah seluruh isi ZIP jika proses deployment hosting memang mengganti seluruh direktori proyek. Pastikan folder `SISWA/js/rapor-digital.js` tetap tersedia. Tidak perlu mengubah konfigurasi Firebase atau menerbitkan Firestore Rules untuk tiga perbaikan jalur file ini.

Sebelum rilis produksi, wajib: (1) jalankan `cd uji && npm install && npm test`; (2) jalankan pengujian `firestore.rules` dengan Firebase Emulator; (3) uji login admin/guru/siswa/orang tua; (4) uji pengiriman tugas dan ujian ke semua jenis kolom penilaian; (5) uji pergantian tahun/semester dan akses rapor periode lama; (6) selesaikan risiko akses dokumen KK.

## 9. Kesimpulan

ZIP ini adalah **versi perbaikan statis yang siap diuji**, bukan pernyataan bahwa aplikasi sudah 100% bebas kesalahan atau siap produksi. Tiga masalah integrasi file yang dapat dibuktikan telah diperbaiki. Risiko privasi pada akses indeks KK dan pengujian runtime/Firestore Emulator masih terbuka dan harus diselesaikan sebelum menyatakan aplikasi stabil serta aman untuk penggunaan sekolah.


---

<!-- sumber: LAPORAN_INTEGRASI_NILAI_TAHAP_LANJUT.md -->

# SAGU — Laporan Pengembangan Integrasi Nilai

Tanggal: 17 Desember 2026
Basis: ZIP SAGU Tahap 8 yang diunggah pengguna dan hasil audit profesional sebelumnya.

## 1. Sasaran
Menyatukan alur nilai tugas, ujian, input nilai guru, nilai akhir, remedial, dan rapor tanpa membuat koleksi akademik baru atau mengubah struktur koleksi Firestore yang sudah dipakai.

## 2. Temuan sebelum perbaikan

| Prioritas | File/lokasi | Temuan | Dampak |
|---|---|---|---|
| Tinggi | `assets/js/nilai-online.js` | Ada implementasi kedua `SAGUNilaiOnline` dengan kontrak parameter berbeda dan jalur penulisan langsung yang berbeda dari modul Guru. | Dua implementasi berpotensi saling menyimpang; pemeliharaan dan pemetaan nilai rawan salah. |
| Tinggi | `GURU/js/nilai-online.js` | Pengiriman online menggunakan `simpanBanyak`, tetapi cache lokal sebelumnya dibentuk dari field dasar tanpa metadata periode/pemilik. | Pembacaan ulang dalam sesi yang sama berpotensi melihat dokumen cache yang tidak lengkap. |
| Tinggi | `GURU/js/tugas-online.js`, `GURU/js/ujian.js` | Pemanggilan penghubung nilai tidak membawa identitas periode dan ID sumber secara eksplisit. | Risiko sinkronisasi historis yang keliru dan sulit menelusuri sumber nilai. |
| Sedang | `assets/js/rapor.js` | Perhitungan rapor memakai nilai asli langsung, sementara halaman Nilai Akhir menerapkan remedial yang selesai. | Nilai akhir pada rapor dapat berbeda dari tampilan Nilai Akhir setelah remedial. |
| Sedang | `assets/js/util.js` | `simpanBanyak()` tidak mengembalikan dokumen lengkap setelah metadata standar ditambahkan. | Pemanggil harus membentuk cache sendiri dan dapat menghilangkan `ta`, `sem`, atau `guruId`. |

## 3. Perbaikan

1. Menetapkan `assets/js/nilai-online.js` sebagai satu implementasi pusat `SAGUNilaiOnline`.
2. Mengarahkan empat halaman buat/hasil tugas dan ujian ke implementasi pusat yang sama.
3. Menjadikan `GURU/js/nilai-online.js` shim kompatibilitas tanpa definisi API kedua.
4. Menyamakan format nilai online dengan format input manual pada koleksi `nilai`.
5. Menggunakan ID deterministik yang sama: `sid('n', ta, sem, kelas, mapel, jenis, tp, nis)`.
6. Mewajibkan NIS; nilai tanpa NIS ditolak agar tidak tercampur berdasarkan nama.
7. Menyimpan metadata `sumberOnline`, `sumberId`, `judulOnline`, `nilaiMaks`, `ta`, `sem`, dan `guruId`.
8. Memvalidasi pemetaan: tugas → Formatif/LM-TG; ujian → Sumatif/UH atau STS/SAS.
9. Menolak pengiriman bila periode sumber berbeda dengan periode yang dipilih. Dokumen sumber historis tidak diubah periodenya secara otomatis.
10. Mencegah penimpaan nilai dari sumber berbeda secara diam-diam. Pengiriman ulang yang berpotensi menimpa memerlukan konfirmasi.
11. Mengubah `simpanBanyak()` agar mengembalikan dokumen lengkap yang benar-benar ditulis, kemudian menggunakan dokumen itu untuk memperbarui cache.
12. Memusatkan rumus penerapan remedial di `terapkanRemedialNilai()` dan menggunakannya pada Nilai Akhir serta Rapor. Nilai asli di koleksi `nilai` tidak diubah.

## 4. File yang berubah

- `assets/js/nilai-online.js`
- `assets/js/util.js`
- `assets/js/rapor.js`
- `GURU/js/nilai-online.js`
- `GURU/js/tugas-online.js`
- `GURU/js/ujian.js`
- `GURU/js/penilaian.js`
- `GURU/tugas/buat-tugas.html`
- `GURU/tugas/hasil-tugas.html`
- `GURU/ujian/buat-ujian.html`
- `GURU/ujian/hasil-ujian.html`
- `uji/nilai-integrasi.js`
- `uji/package.json`
- `PANDUAN_INTEGRASI_NILAI.md`
- `LAPORAN_INTEGRASI_NILAI_TAHAP_LANJUT.md`

## 5. Hasil pemeriksaan yang dijalankan

| Pemeriksaan | Hasil |
|---|---|
| `node --check` seluruh JavaScript proyek | Lulus |
| Uji kontrak nilai online dan remedial (`node uji/nilai-integrasi.js`) | Lulus |
| Referensi aset lokal pada HTML | Tidak ada referensi file lokal yang hilang; tiga kecocokan dinamis/template dikecualikan |
| Konsistensi satu implementasi penghubung pada halaman tugas/ujian | Empat halaman memuat `assets/js/nilai-online.js` yang sama |
| Uji jsdom seluruh halaman/menu | Belum dapat dijalankan; paket `jsdom` tidak tersedia pada cache npm offline |
| Uji Firestore Rules/Emulator dan Firebase produksi | Belum dijalankan; memerlukan Firebase Emulator atau proyek Firebase yang diotorisasi |

Uji kontrak mandiri memeriksa pemetaan tugas dan ujian, ID dokumen deterministik, pembaruan sumber yang sama tanpa duplikasi, penolakan penimpaan dari sumber berbeda, penolakan beda periode, metadata `ta`/`sem`/`guruId`, serta penerapan remedial yang dibatasi KKTP dan tidak mengubah nilai asli.

## 6. Dampak database dan keamanan

- Tidak ada koleksi baru.
- Tidak ada penggantian nama koleksi.
- Tidak ada migrasi massal atau penghapusan dokumen lama.
- Koleksi utama nilai tetap `nilai` (Firestore path yang dipetakan aplikasi tetap mengikuti konfigurasi `sagu_nilai`).
- `firestore.rules` tidak diubah pada tahap ini; karena itu tidak diperlukan deploy Rules baru untuk perubahan kode ini. Pengujian Rules nyata tetap wajib sebelum produksi.
- Tidak menggunakan Cloud Functions.

## 7. Batas verifikasi

Perbaikan dan uji lokal tidak membuktikan bahwa seluruh alur berhasil pada Firebase nyata. Sebelum produksi, lakukan uji staging dengan satu kelas dan satu siswa uji: buat tugas, kirim, nilai, cek satu dokumen `nilai`; buat ujian, nilai, cek dokumen yang sama formatnya; periksa rekap, nilai akhir, remedial selesai, susun rapor, lalu bandingkan nilai akhir rapor dengan tampilan Nilai Akhir pada periode yang sama. Uji juga pergantian tahun/semester dan akses admin/guru/siswa/wali murid.


---

<!-- sumber: LAPORAN_OPTIMASI_FIRESTORE_TAHAP_9.md -->

# Laporan Optimasi Firestore SAGU — Tahap 9

Tanggal pengerjaan: 18 Desember 2026

## Tujuan

Mengurangi pembacaan Firestore yang berulang saat pengguna berpindah halaman atau membuka kembali modul yang sama, tanpa menghilangkan fitur, mengubah struktur koleksi, atau mengorbankan pembaruan data penting.

## Temuan dari audit sumber

- Mesin cache pusat `Memo` sudah tersedia dan menggabungkan permintaan identik yang sedang berjalan.
- Banyak daftar utama sudah melewati `DB.list()`, tetapi sejumlah query khusus masih membaca Firestore langsung setiap kali halaman dirender.
- Modul siswa melakukan query daftar tugas/ujian dan membaca dokumen status pengumpulan/jawaban per tugas/ujian.
- Dashboard admin membaca jurnal terbaru secara langsung.
- Rapor digital dan pembentukan rapor membaca query rapor langsung.
- Dashboard Analitik dan Monitoring Guru membaca koleksi tugas/ujian/presensi guru langsung. Analitik juga membaca subkoleksi pengumpulan/jawaban untuk tiap tugas/ujian.
- Tidak ditemukan pemanggilan `onSnapshot()` dalam berkas JavaScript proyek saat audit ini dilakukan. Dengan demikian, tidak ada listener realtime yang perlu dimatikan.

## Perubahan yang diterapkan

| Modul | Perubahan | TTL / pembaruan |
|---|---|---|
| Dashboard | Jurnal terbaru memakai cache pusat | 60 detik; otomatis kedaluwarsa saat koleksi jurnal ditulis |
| Nilai Saya | Query nilai per NIS dan periode memakai cache pusat | 45 detik; invalidasi otomatis oleh penulisan koleksi nilai |
| Rapor Digital | Query rapor terbit per NIS memakai cache pusat | 60 detik; invalidasi otomatis oleh penulisan koleksi rapor |
| Penyusunan Rapor | Pemeriksaan rapor per kelas dan periode memakai cache | 30 detik; invalidasi otomatis oleh penulisan rapor |
| Tugas Siswa | Daftar tugas per kelas dan status pengumpulan per tugas memakai cache | 30 detik untuk daftar, 15 detik untuk status; status dihapus dari cache setelah siswa menyimpan tugas |
| Ujian Siswa | Profil siswa menggunakan `getDok`; daftar ujian dan status jawaban memakai cache | 20 detik untuk daftar, 15 detik untuk status; status jawaban dihapus setelah ujian terkirim |
| Tugas Guru | Daftar tugas guru memakai cache pusat lintas halaman | 45 detik; invalidasi saat dokumen tugas berubah |
| Ujian Guru | Daftar ujian guru memakai cache pusat lintas halaman | 2 menit; invalidasi saat dokumen ujian berubah |
| Integrasi nilai online | Pemeriksaan benturan tujuan nilai memakai cache query sumber | 45 detik; invalidasi saat sumber tugas/ujian berubah |
| Dashboard Analitik | Tidak lagi memaksa `DB.list()` membaca ulang semua data setiap kali; daftar tugas/ujian dan subkoleksinya memakai cache | 30 detik untuk daftar, 20 detik untuk subkoleksi |
| Monitoring Guru | Tugas, ujian, dan presensi guru memakai cache pusat | 30 detik; tombol Muat Ulang tetap memaksa pembacaan baru |

Data subkoleksi pengumpulan dan jawaban siswa hanya disimpan di memori, tidak ditulis ke `sessionStorage`. Ini menjaga agar isi jawaban pribadi tidak tertinggal sebagai cache persisten.

## Yang sengaja tidak diubah

- Tidak ada koleksi, nama field, ID dokumen, atau struktur Firestore yang diubah.
- Tidak ada data Firestore yang dihapus atau dimigrasikan.
- Tidak ada perubahan pada Firebase config atau Firestore Security Rules.
- Tidak ada `onSnapshot()` yang dimatikan karena tidak ditemukan listener realtime di berkas JavaScript proyek.
- Pembacaan untuk autentikasi, transaksi, pemuatan soal ketika ujian dikerjakan, dan operasi yang memerlukan kondisi server terbaru tetap dilakukan langsung.
- Query yang berpotensi memerlukan perubahan aturan/index (misalnya collection-group atau perubahan pagination) tidak dipaksakan.

## Pengujian

1. `node --check` pada seluruh berkas JavaScript: **lulus**.
2. `node uji/nilai-integrasi.js`: **lulus**.
3. `node uji/optimasi-firestore.js`: **lulus**. Memeriksa adanya cache TTL pada modul sasaran, invalidasi cache setelah siswa mengumpulkan tugas/ujian, privasi cache subkoleksi, dan audit listener.
4. Pengujian suite berbasis jsdom belum dapat dijalankan karena paket `jsdom` tidak tersedia di lingkungan ini (`MODULE_NOT_FOUND`).
5. Pengujian terhadap Firestore produksi/Emulator belum dilakukan. Karena itu, hasil ini merupakan verifikasi kode dan kontrak lokal, bukan klaim bahwa semua jalur sudah lolos uji langsung terhadap database sekolah.

## Dampak yang diharapkan

- Membuka ulang modul atau berpindah halaman dalam masa TTL dapat menggunakan hasil cache tanpa membaca dokumen yang sama lagi.
- Membaca daftar tugas/ujian guru yang sama di halaman berbeda tidak selalu memicu query baru.
- Dashboard Analitik tidak lagi sengaja melewati cache daftar akademik setiap kali dimuat.
- Status pengumpulan/jawaban siswa tetap diperbarui segera setelah siswa sendiri berhasil mengirim; perubahan guru akan terlihat setelah cache singkat habis atau pengguna memuat ulang.

Tidak dicantumkan persentase penghematan karena angka sebenarnya bergantung pada pola pemakaian, jumlah tugas/ujian, jumlah siswa, dan frekuensi kunjungan. Bandingkan tab Usage Firestore pada rentang waktu dan hari aktivitas sekolah yang sebanding setelah versi ini dipasang.

## Rekomendasi setelah deploy

1. Simpan ZIP versi lama sebagai cadangan.
2. Deploy versi ini tanpa mengubah Rules.
3. Uji login setiap peran, Nilai Saya, Rapor Digital, Tugas Siswa, Ujian Siswa, input nilai guru, Dashboard Analitik, dan Monitoring Guru.
4. Bandingkan Reads serta Rules metrics setelah 24–48 jam sekolah aktif.
5. Jika masih tinggi, identifikasi halaman/query penyumbang melalui Query Insights sebelum mengubah struktur data atau Rules.

## Konsolidasi Firestore Security Rules
Dua file rules (`firestore.rules` dan `firestore (1).rules`) telah dikonsolidasikan menjadi satu file, yaitu `firestore.rules`. Aturan validasi koreksi mandiri dan antrean sinkronisasi yang lebih ketat dari file utama dipertahankan. Kompatibilitas pembaruan kredensial guru melalui `guruDocId` dari file kedua ditambahkan dengan pembatasan hanya pada field `sandi` dan `sandiDiganti`. Aturan pembaruan terbatas salinan nama guru pada `sagu_penugasan` sudah tersedia pada file utama dan tetap dipertahankan. File duplikat `firestore (1).rules` dihapus dari paket.


---

<!-- sumber: LAPORAN_PERBAIKAN.md -->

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


---

<!-- sumber: LAPORAN_SINKRONISASI.md -->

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


---

<!-- sumber: LAPORAN_SPA_PARTIAL_RENDERING_TAHAP_10.md -->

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


---

<!-- sumber: LAPORAN_TAHAP_1_GURU_UMUM.md -->

# Laporan SAGU — Tahap 1: GuruUmum

## Sumber
ZIP dasar: `SAGU-UI-GLOBAL-TAHAP-11.zip`. Struktur proyek dipertahankan.

## Pemetaan peran berdasarkan isi kode
| Peran | Path |
|---|---|
| IMPOR-GURU | `ADMIN/js/import-guru.js` |
| IMPOR-SISWA | `ADMIN/js/import-siswa.js` |
| IMPOR-UMUM | `ADMIN/js/import-umum.js` |
| KK-INDEKS | `ADMIN/js/kk-indeks.js` |
| DATA-MASTER | `ADMIN/js/data-master.js` |
| PENGATURAN | `ADMIN/js/pengaturan.js` |
| HELPER | `assets/js/helper.js` |
| UTIL | `assets/js/util.js` |
| SINKRON | `ADMIN/js/sinkron.js` |
| CACHE | `assets/js/cache.js` |
| PROFIL-SISWA | `SISWA/profil/profil.html` |
| PROFIL-ORTU | `ORANGTUA/js/pengaturan.js` |
| RULES | `firestore.rules` |
| HTML | 98 halaman HTML berisi tag script; pemetaan halaman diperiksa dari isi tag script. |

Seluruh peran yang diminta ditemukan. Untuk HELPER, ketiga fungsi `Page(c)`, `ProfilSaya()`, dan `rambatSiswa` ditemukan di `assets/js/helper.js`. Untuk UTIL, kedua penanda `Q=id=>document.getElementById(id)` dan `bukaModal` ditemukan bersama di `assets/js/util.js`.

## Perubahan Tahap 1
1. Menambahkan `assets/js/guru-umum.js` sebagai satu sumber aturan normalisasi, validasi, ID, kredensial, indeks, pencocokan, penerapan perubahan, antrian, dan penyimpanan guru.
2. Mengganti logika duplikat di `ADMIN/js/import-guru.js` agar memakai `GuruUmum`, mendeteksi NIP ganda dalam satu file, menampilkan ringkasan NIP yang berubah, dan memasang toolbar melalui `ImpUmum.pasangBar`.
3. Mengubah tambah manual guru di `ADMIN/js/data-master.js` agar menggunakan aturan yang sama dengan impor. Perubahan ID/NIP meminta konfirmasi.
4. Mengubah pembuatan kredensial pada `AdmPengaturan.akunGuru()` agar memakai `GuruUmum.kredensial()` dan domain dari `GuruUmum.DOMAIN`.
5. Memasang `guru-umum.js` pada halaman Data Guru dan Akun Guru sebelum berkas yang memakainya.
6. Menambahkan uji kontrak `uji/guru-umum.js` dan memasukkannya ke skrip pengujian `uji/package.json`.

## Berkas berubah/ditambah
- `ADMIN/js/import-guru.js` — diubah
- `ADMIN/js/data-master.js` — diubah
- `ADMIN/js/pengaturan.js` — diubah
- `ADMIN/data-master/guru.html` — diubah
- `ADMIN/pengaturan/akun-guru.html` — diubah
- `assets/js/guru-umum.js` — baru
- `uji/guru-umum.js` — baru
- `uji/package.json` — diubah
- `LAPORAN_TAHAP_1_GURU_UMUM.md` — baru

## Pengujian
- `node uji/guru-umum.js`: LULUS (normalisasi, validasi NIP/HP, deteksi kerusakan Excel, ID dokumen, akun, pencocokan, data tetap, pemindahan NIP).
- `node --check` untuk seluruh berkas `.js`: LULUS.
- Pemeriksaan referensi `script src` lokal seluruh HTML: tidak ditemukan referensi yang hilang.
- Pengujian browser dan transaksi Firebase langsung: belum dilakukan.

## Batas tahap
Hanya Tahap 1 yang dikerjakan. Tahap 2–6 belum disentuh. `firestore.rules`, struktur koleksi, ID/email akun login, dan logika Aktifkan/Nonaktifkan akun tidak diubah.


---

<!-- sumber: LAPORAN_TAHAP_2_SISWA_UMUM.md -->

# Laporan Tahap 2 — SiswaUmum

## Hasil

Aturan validasi dan penyimpanan data siswa dipusatkan pada `assets/js/siswa-umum.js` melalui objek global `SiswaUmum`. Tambah manual dan impor kini menggunakan alur `muatIndeks()` → `terapkan()` → `simpan()` yang sama.

### Perubahan fungsi

- Normalisasi NIS, nama, kelas, L/P, agama, No KK, dan HP dipindahkan ke `SiswaUmum`.
- NIS divalidasi 4–20 digit; nama minimal 2 karakter; kelas dan L/P wajib; agama divalidasi bila diisi; No KK wajib 16 digit; HP divalidasi bila diisi.
- No KK yang terbaca sebagai notasi ilmiah `E+` ditolak dengan pesan agar kolom Excel diatur sebagai Teks.
- Kelas mengikuti ejaan kelas yang sudah dipakai siswa lain.
- `muatIndeks()` membaca `sagu_siswa` satu kali untuk membangun `petaNis` dan `petaKelas`.
- `terapkan()` membedakan data baru, berubah, tetap, dan galat; hanya field yang berubah yang ditulis. Perpindahan kelas menambah `riwayatKelas` dengan `kelasId`, tahun ajaran, semester, dan tanggal.
- `simpan()` menggunakan batch 150 siswa, menyelaraskan indeks KK dalam batch yang sama, merambatkan perubahan nama/kelas, menyinkronkan kelas baru dan akses saat kelas berubah, serta membuang cache siswa/kelas terkait.
- `hapus()` memeriksa `Sinkron.dipakai`, lalu menghapus dokumen siswa dan entri indeks KK dalam satu batch.
- Impor melewati NIS ganda dalam satu berkas dan melaporkan nomor barisnya.
- Form Data Siswa menggunakan `SiswaUmum` untuk tambah/ubah/hapus. NIS pada formulir ubah menjadi readonly karena NIS merupakan ID dokumen.
- Kolom No KK pada form manual ditetapkan wajib agar sama dengan aturan impor.

## Berkas berubah / ditambahkan

| Status | Path | Keterangan |
|---|---|---|
| Baru | `assets/js/siswa-umum.js` | Pusat aturan validasi, pencocokan, simpan, hapus, indeks KK, dan cache siswa. |
| Diubah | `ADMIN/js/import-siswa.js` | Menggunakan `SiswaUmum`; duplikat NIS dilaporkan sebagai baris dilewati. |
| Diubah | `assets/js/helper.js` | Jalur CRUD `Page()` untuk `col: 'siswa'` dialihkan ke `SiswaUmum`; `VALID.siswa` dan jalur CRUD siswa langsung dihapus; NIS readonly saat edit. |
| Diubah | `ADMIN/js/data-master.js` | No KK tidak lagi ditandai opsional pada form Data Siswa. |
| Diubah | `ADMIN/data-master/siswa.html` | Memuat `siswa-umum.js` setelah `import-umum.js` dan sebelum `data-master.js` / `import-siswa.js`. |
| Baru | `uji/siswa-umum.js` | Uji normalisasi, validasi, indeks satu baca, tambah/tetap/ubah, riwayat, batch, rambat, dan hapus. |
| Diubah | `uji/package.json` | Menambahkan uji `siswa-umum.js` ke `test` dan `test:cepat`. |

Tidak ada berkas lain yang diubah pada tahap ini. Berkas Tahap 1 tetap dipertahankan.

## Pengujian

- `node --check` untuk seluruh 81 berkas JavaScript: lulus.
- `node uji/guru-umum.js`: lulus.
- `node uji/siswa-umum.js`: lulus.
- Pemeriksaan 1.172 referensi `<script src>` lokal pada HTML: tidak ada yang hilang.
- `npm run test:cepat` tidak dijalankan karena folder `uji/node_modules` tidak tersedia.
- Pengujian browser nyata dan Firebase aktif/emulator belum dilakukan; perlu diuji setelah ZIP dipasang pada lingkungan aplikasi.

## Catatan

Tahap ini tidak mengubah struktur koleksi, ID dokumen siswa (NIS), aturan Firestore, maupun fitur lain di luar jalur Data Siswa. Tahap 3 dan seterusnya belum dikerjakan.


---

<!-- sumber: LAPORAN_TAHAP_3_PROFIL_SINKRON.md -->

# Laporan Tahap 3 — Profil Mandiri dan Antrian Sinkronisasi

## Ringkasan

Tahap 3 menambahkan alur perubahan profil mandiri untuk guru, siswa, dan orang tua. Pengguna non-admin hanya mengubah data diri atau biodata anak yang terhubung pada akunnya. Perubahan lintas dokumen diproses melalui `sagu_sinkron` oleh admin, tanpa polling.

## Perubahan

1. `assets/js/guru-umum.js`
   - Menambahkan `GuruUmum.sinkronProfil(me, u)`.
   - Memvalidasi nama, NIP, dan HP dengan aturan GuruUmum.
   - Memeriksa NIP duplikat bila pembacaan diizinkan; jika Rules menolak pembacaan, pemeriksaan dilewati.
   - Memperbarui `sagu_users/{uid}` dan mencoba memperbarui `sagu_guru/{me.guruDocId}` tanpa memindahkan ID dokumen.
   - Saat nama berubah, mencoba memperbarui field `guru` pada penugasan milik guru.
   - Membuat/menimpa antrean `sagu_sinkron/guru_{uid}` dan membuang cache terkait.
   - Mengembalikan `adminIkut:false` bila pembaruan Data Guru/penugasan/antrian tidak seluruhnya berhasil.

2. `assets/js/siswa-umum.js`
   - Menambahkan `SiswaUmum.sinkronProfil(me, nis, u)`.
   - Menggunakan `olah(..., {parsial:true})` untuk validasi bidang profil yang boleh diubah.
   - Membatasi siswa ke NIS sendiri dan orang tua ke NIS anak yang ada pada `ME.anak`.
   - Menulis hanya bidang siswa yang berubah pada `sagu_siswa/{nis}`.
   - Siswa memperbarui dokumen `sagu_users` miliknya; orang tua hanya memperbarui salinan `anak[]` pada dokumen miliknya.
   - Membuat/menimpa `sagu_sinkron/siswa_{nis}` dan membuang cache kelas/siswa terkait.

3. `assets/js/helper.js`
   - Memperluas `rambatSiswa()` agar nama pada akun pengguna dengan role `siswa` dan NIS yang sama ikut diperbarui.
   - Mempertahankan snapshot kelas pada catatan lama; kelas aktif pada penugasan wali siswa dan salinan akun orang tua tetap diselaraskan.
   - Mengubah `ProfilSaya()` sesuai peran: guru, orang tua, dan admin.
   - Profil guru: nama, NIP, HP, foto dapat diperbarui; email readonly.
   - Profil orang tua: nama, HP, foto, serta kartu biodata setiap anak (nama, L/P, agama, HP). NIS, kelas, dan No. KK readonly.
   - Jika `izinKoreksiSendiri === false`, bidang profil non-admin readonly dan keterangan ditampilkan.
   - Menambahkan tombol Ajukan koreksi sebagai pengantar fitur Tahap 4.

4. `SISWA/profil/profil.html`
   - Mengambil biodata dari dokumen `sagu_siswa/{ME.nis}`.
   - Menampilkan NIS/NISN dari `ME.nis`, kelas dan No. KK readonly.
   - Menyediakan edit nama, L/P, agama, HP, dan foto, serta tetap mempertahankan fitur ganti kata sandi.
   - Menambahkan tombol Ajukan koreksi untuk NIS/kelas/No. KK (fitur pengajuan aktif pada Tahap 4).

5. `ADMIN/js/sinkron.js`
   - Menambahkan `Sinkron.prosesAntrianProfil()` yang membaca `sagu_sinkron` satu kali dengan `limit(50)`.
   - Jenis siswa diproses melalui `rambatSiswa`; jenis guru memperbarui `sagu_kelas.wali` untuk dokumen dengan `waliId` yang cocok.
   - Dokumen antrean hanya dihapus setelah pemrosesan berhasil.
   - Menambahkan badge antrean dan `Sinkron.bukaAdmin()`.

6. `assets/js/auth.js`
   - Memanggil pemroses antrean otomatis maksimal sekali per 10 menit per sesi admin saat membuka Dashboard Admin, Data Siswa, Data Guru, atau Data Kelas.
   - Tidak menggunakan polling.

7. `ADMIN/js/pengaturan.js`
   - Menambahkan tombol manual **Proses maksimal 50 perubahan** pada Pemeliharaan Data.

8. Halaman pemuatan script
   - `GURU/pengaturan/profil.html`: memuat `guru-umum.js`.
   - `ORANGTUA/pengaturan/profil.html`: memuat `siswa-umum.js`.
   - `SISWA/profil/profil.html`: memuat `siswa-umum.js`.
   - `GURU/js/pengaturan.js`: memperbarui komentar yang sebelumnya menyatakan nama/NIP hanya diubah admin.

9. Pengujian
   - `uji/profil-sinkron.js`: uji sinkron profil guru, siswa, dan orang tua.
   - `uji/antrian-profil.js`: uji pemrosesan antrean siswa/guru.
   - `uji/package.json`: memasukkan dua uji baru ke skrip test dan test:cepat.

## Berkas berubah/ditambahkan

- `ADMIN/js/pengaturan.js`
- `ADMIN/js/sinkron.js`
- `GURU/js/pengaturan.js`
- `GURU/pengaturan/profil.html`
- `ORANGTUA/pengaturan/profil.html`
- `SISWA/profil/profil.html`
- `assets/js/auth.js`
- `assets/js/guru-umum.js`
- `assets/js/helper.js`
- `assets/js/siswa-umum.js`
- `uji/package.json`
- `uji/profil-sinkron.js` (baru)
- `uji/antrian-profil.js` (baru)

## Pengujian yang dilakukan

- `node --check` seluruh berkas JavaScript proyek: lulus.
- Pemeriksaan sintaks inline script pada tiga halaman profil yang berubah: lulus.
- Pemeriksaan 1.175 referensi script lokal pada seluruh HTML: 0 referensi hilang.
- `node uji/guru-umum.js`: lulus.
- `node uji/siswa-umum.js`: lulus.
- `node uji/profil-sinkron.js`: lulus.
- `node uji/antrian-profil.js`: lulus.
- `npm test` lengkap tidak dijalankan karena `node_modules` tidak tersedia pada lingkungan kerja.
- Belum diuji pada browser nyata dan Firebase proyek aktif/emulator.

## Catatan batasan dan keamanan

- `firestore.rules` tidak diubah pada Tahap 3. Pembatasan otorisasi sisi server akan dikerjakan pada Tahap 5; sebelum Rules Tahap 5 dipublikasikan, jangan menganggap pembatasan UI sebagai pengamanan server.
- Pemeriksaan NIP guru bersifat best-effort bila Rules melarang pembacaan indeks guru.
- Tombol Ajukan koreksi pada profil siswa/orang tua saat ini menampilkan keterangan bahwa fitur akan diaktifkan pada Tahap 4; belum membuat dokumen koreksi.
- Pemroses otomatis mengambil maksimal 50 antrean per pemanggilan. Tombol manual juga memproses maksimal 50 per klik.


---

<!-- sumber: LAPORAN_TAHAP_4_KOREKSI_NIS.md -->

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


---

<!-- sumber: LAPORAN_TAHAP_5_FIRESTORE_RULES.md -->

# LAPORAN TAHAP 5 — FIRESTORE RULES

## Ruang lingkup
Tahap ini hanya memperbarui `firestore.rules` dan menambahkan pemeriksaan statis. Tidak ada perubahan pada halaman, alur CRUD, impor, profil, atau struktur koleksi aplikasi.

## Pemetaan berkas dari isi kode Tahap 4
Pemetaan diperiksa ulang pada sumber Tahap 4, berdasarkan deklarasi/fungsi dan penggunaan koleksi, bukan asumsi nama berkas:

| Peran/area | Path yang ditemukan |
|---|---|
| Impor guru (`function ImportGuru()`) | `ADMIN/js/import-guru.js` |
| Impor siswa | `ADMIN/js/import-siswa.js` |
| Objek utilitas impor (`ImpUmum`) | `ADMIN/js/import-umum.js` |
| Indeks Kartu Keluarga | `ADMIN/js/kk-indeks.js` |
| Data Master | `ADMIN/js/data-master.js` |
| Pengaturan admin | `ADMIN/js/pengaturan.js` |
| Helper/profil | `assets/js/helper.js` |
| Utilitas umum | `assets/js/util.js` |
| Pemroses antrean sinkron | `ADMIN/js/sinkron.js` |
| Cache `Memo` | `assets/js/cache.js` |
| Profil siswa | `SISWA/profil/profil.html` |
| Pengaturan/profil orang tua | `ORANGTUA/js/pengaturan.js` dan `assets/js/helper.js` |
| Aturan Firestore yang diperbarui | `firestore.rules` |

## Perubahan Rules

1. **`sagu_users/{uid}`** — admin tetap dapat mengelola akun. Pemilik hanya dapat memperbarui field sesuai peran:
   - guru: `nama`, `nip`, `hp`, `foto`;
   - siswa: `nama`, `jk`, `agama`, `hp`, `foto`;
   - wali murid: `nama`, `hp`, `foto`, `anak`.
   Field identitas/otorisasi seperti `role`, `email`, `uid`, `aktif`, `guruDocId`, `nis`, dan `anakNis` tidak termasuk daftar perubahan pemilik.
2. **`sagu_guru/{id}`** — guru dapat memperbarui dokumen yang `uid`-nya sama dengan UID login, hanya untuk `nama`, `nip`, `hp`, `diperbaruiPada`, `sandi`, dan `sandiDiganti`.
3. **`sagu_siswa/{nis}`** — siswa pemilik NIS atau orang tua yang memiliki NIS anak pada `anakNis` dapat mengubah hanya `nama`, `jk`, `agama`, `hp`, dan `diperbaruiPada`. Izin mengikuti `sagu_pengaturan/utama.izinKoreksiSendiri`; bila flag bernilai `false`, perubahan ditolak. Admin tetap dapat mengelola master.
4. **`sagu_penugasan`** — guru hanya dapat memperbarui field `guru` pada penugasan dengan `guruId` miliknya.
5. **`sagu_sinkron/{id}`** — guru hanya dapat menulis antrean profilnya sendiri; siswa/orang tua hanya dapat menulis antrean untuk NIS sendiri/anak. Baca dan hapus khusus admin.
6. **`sagu_koreksi/{id}`** — pemohon hanya dapat membuat permintaan sah untuk NIS sendiri/anak dan membaca permintaan miliknya. Keputusan update dan penghapusan hanya admin.
7. **`sagu_kk/{nokk}`** — `get` untuk pengguna login diizinkan; `list` ditolak; operasi tulis tetap khusus admin.

Setiap blok baru/perubahan diberi komentar langsung di `firestore.rules`. Fungsi bantu mengikuti pola fungsi yang sudah ada (`sadm`, `sguru`, `swm`, `ssiswa`, `sanak`, `sakt`).

## Keterbatasan yang dicatat

- Rules dapat membatasi agar pemilik hanya mengubah field `anak`, tetapi tidak memvalidasi penuh isi dan semantik setiap objek dalam array `anak[]`.
- Dokumen `sagu_guru` lama yang belum memiliki field `uid` tidak memenuhi syarat update mandiri guru. Admin perlu melengkapi `uid` pada dokumen guru yang sesuai sebelum fitur edit profil guru pada dokumen tersebut berhasil.
- ID koreksi deterministik `NIS_field` mencegah banyak dokumen untuk pasangan yang sama, tetapi Rules tidak dapat sekaligus menyembunyikan isi permintaan dari pemohon lain dan memberi pemohon lain hak `get` hanya untuk memeriksa status duplikasi. Jika dokumen menunggu dibuat pemohon berbeda, transaksi `get` dari pemohon baru dapat ditolak. Perilaku ini perlu diuji dan bila perlu diselesaikan pada alur aplikasi berikutnya tanpa membuka isi permintaan.
- Rules tidak menjamin seluruh batch migrasi NIS lintas koleksi akan berhasil jika sebagian koleksi belum memiliki aturan akses yang sesuai. Perubahan otorisasi koleksi lain tidak termasuk Tahap 5.
- Pemeriksaan statis bukan pengganti kompilasi dan pengujian Firebase Emulator.

## Pengujian

- `node uji/firestore-rules-static.js` — **lulus 23 pemeriksaan statis** struktur, blok, dan pembatasan field.
- `node --check` seluruh berkas JavaScript proyek — **lulus**.
- `node uji/guru-umum.js`, `siswa-umum.js`, `profil-sinkron.js`, `antrian-profil.js`, dan `koreksi-nis.js` — **lulus**.
- Pengujian halaman lengkap melalui `uji/run.js` belum dapat dijalankan karena paket `jsdom` tidak terpasang.
- Firebase Emulator/Rules Playground belum dijalankan karena Firebase CLI dan `@firebase/rules-unit-testing` tidak tersedia di lingkungan ini. Karena itu file belum diklaim lolos kompilasi Rules Emulator.

## WAJIB dilakukan manual sebelum fitur dipakai

**File `firestore.rules` ini HARUS dipublikasikan manual ke Firebase Console.**

1. Buka Firebase Console dan pilih proyek `my-aplikasi-pembelajaran`.
2. Masuk ke **Firestore Database → Rules**.
3. Cadangkan Rules aktif terlebih dahulu.
4. Salin seluruh isi `firestore.rules` dari paket Tahap 5 ke editor Rules.
5. Tinjau perubahan, lalu klik **Publish**.
6. Uji login admin, guru, siswa, dan orang tua. Uji juga bahwa pemilik tidak dapat mengubah `role`, `email`, `aktif`, `nis`, atau `anakNis`.

Jangan menganggap aturan aktif hanya karena file lokal sudah diperbarui. Sampai tombol **Publish** ditekan di Firebase Console, Firebase tetap memakai Rules sebelumnya.


---

<!-- sumber: LAPORAN_TAHAP_6_CACHE_UJI.md -->

# Laporan Tahap 6 — Cache dan Uji Menyeluruh

## Dasar pengerjaan

Paket sumber adalah hasil Tahap 5 (`SAGU-TAHAP-5-FIRESTORE-RULES.zip`). Jalur inti diidentifikasi melalui isi kode:

- `ADMIN/js/import-guru.js` — `function ImportGuru()`
- `ADMIN/js/import-siswa.js` — `function ImportSiswa()`
- `ADMIN/js/import-umum.js` — objek `ImpUmum`
- `ADMIN/js/kk-indeks.js` — indeks KK
- `ADMIN/js/data-master.js` dan `assets/js/helper.js` — tambah manual guru/siswa
- `assets/js/guru-umum.js` dan `assets/js/siswa-umum.js` — mesin data master/profil/koreksi
- `assets/js/firebase-config.js` — pengait seluruh penulisan Firestore
- `assets/js/cache.js` — mesin `Memo`
- `ADMIN/js/sinkron.js` — pemroses antrean profil
- `ADMIN/js/pengaturan.js` — persetujuan koreksi

## Perubahan Tahap 6

1. **Invalidasi cache diverifikasi.** Pengait Firestore di `assets/js/firebase-config.js` menghapus prefix `sagu_` melalui fungsi `nm()` sebelum memanggil `Memo.tandai()`. Karena itu penulisan ke `sagu_guru`, `sagu_siswa`, `sagu_users`, `sagu_penugasan`, dan koleksi terkait membatalkan cache bernama `guru`, `siswa`, `users`, `penugasan`, dan seterusnya. Pengait mencakup `set`, `update`, `delete`, `add`, serta operasi `WriteBatch.commit()`. `guru:daftar` bergantung pada `guru`; `siswa:k:<kelas>` bergantung pada `siswa`. Tidak diperlukan perubahan pada mesin cache inti.
2. **Migrasi NIS diperbaiki.** `assets/js/siswa-umum.js` sebelumnya mengakses koleksi referensi seperti `presensi`, `nilai`, dan `penugasan` melalui Firestore langsung tanpa prefix. Database SAGU menggunakan nama koleksi `sagu_*`. Query migrasi kini memakai `sagu_` + nama koleksi dan `sagu_penugasan`, sehingga membaca/memperbarui koleksi yang benar dan sesuai dengan Rules.
3. **Impor guru mengikuti navigasi SPA.** `ADMIN/js/import-guru.js` tidak lagi memanggil `location.reload()` setelah impor berhasil. Halaman Data Guru diperbarui melalui `SAGURouter.refresh()`.
4. **Dialog konsisten dengan UI global.** Prompt catatan persetujuan/penolakan admin pada `ADMIN/js/pengaturan.js` memakai `SAGUUI.prompt()`. Fallback dialog koreksi dan konfirmasi migrasi NIS pada `assets/js/siswa-umum.js` menggunakan UI SAGU, bukan dialog browser bawaan.
5. **Pengujian otomatis ditambah.** `uji/tahap6-menyeluruh.js` menguji kontrak manual/impor, no-op impor ulang, perubahan NIP, UID/aktif/guruDocId, jalur profil/koreksi, dan cache. `uji/migrasi-nis-runtime.js` menguji migrasi lintas koleksi, jumlah dampak, cadangan, konfirmasi, batch 400, pemulihan setelah batch gagal, dan eksekusi ulang. Kedua tes dimasukkan ke skrip npm dan tersedia sebagai `npm run test:stage6` tanpa ketergantungan `jsdom`.
6. **Panduan uji manual dibuat** di `PANDUAN_UJI_MANUAL_TAHAP_6.md` untuk skenario A–L.

## Berkas berubah/ditambahkan

- `assets/js/siswa-umum.js`
- `ADMIN/js/import-guru.js`
- `ADMIN/js/pengaturan.js`
- `uji/koreksi-nis.js`
- `uji/package.json`
- `uji/tahap6-menyeluruh.js` (baru)
- `uji/migrasi-nis-runtime.js` (baru)
- `PANDUAN_UJI_MANUAL_TAHAP_6.md` (baru)
- `LAPORAN_TAHAP_6_CACHE_UJI.md` (baru)

## Hasil uji otomatis

Lulus:

- `uji/firestore-rules-static.js` — 23 pemeriksaan statis.
- `uji/guru-umum.js`.
- `uji/siswa-umum.js`.
- `uji/profil-sinkron.js`.
- `uji/antrian-profil.js`.
- `uji/ui-global.js`.
- `uji/spa-partial.js` — 10 kontrak SPA, termasuk impor guru tanpa full reload.
- `uji/nilai-integrasi.js`.
- `uji/optimasi-firestore.js`.
- `uji/koreksi-nis.js`.
- `uji/tahap6-menyeluruh.js`.
- `uji/migrasi-nis-runtime.js` — termasuk lebih dari 400 operasi dan simulasi batch kedua gagal lalu dilanjutkan.

Pemeriksaan struktur proyek:

- Seluruh 87 berkas JavaScript diperiksa sintaksnya.
- Seluruh 100 halaman HTML diperiksa: 1.190 referensi script lokal tanpa berkas hilang.
- 100 blok JavaScript inline pada halaman HTML diperiksa sintaksnya.
- Arsip ZIP diperiksa integritasnya.

## Batasan yang belum dapat dibuktikan lokal

- `node_modules` tidak tersedia, sehingga `uji/run.js` yang memerlukan `jsdom` (uji render halaman dan integrasi UI end-to-end) tidak dijalankan. Uji `ui-global.js` dan `spa-partial.js` yang bersifat statis tetap dijalankan dan lulus.
- Firebase Emulator/Firestore Rules runtime dan Firebase proyek aktif tidak tersedia. Rules Tahap 5 harus sudah dipublikasikan pada proyek staging untuk uji manual.
- Tidak ada perubahan data pada Firebase aktif. Migrasi NIS diuji menggunakan Firestore tiruan.

## Kesimpulan

Tahap 6 selesai pada sisi kode dan pengujian lokal yang tersedia. Semua jalur penulisan utama menggunakan mesin data bersama atau melewati pengait invalidasi cache. Ditemukan dan diperbaiki kesalahan prefix koleksi pada migrasi NIS. Sebelum dipakai pada data sekolah aktif, jalankan daftar uji manual di Firebase staging dan pastikan cadangan tersedia.


---

<!-- sumber: LAPORAN_UI_GLOBAL_TAHAP_11.md -->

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


---

<!-- sumber: CATATAN_REVISI.md -->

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
