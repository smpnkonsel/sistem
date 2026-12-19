# Panduan Pengguna & Uji SAKTI

Gabungan seluruh panduan (sebelumnya 9 berkas terpisah).

## Daftar isi

- Panduan Akun Siswa
- Panduan Analitik Sekolah
- Panduan Bank Soal
- Panduan Integrasi Nilai
- Panduan Monitoring Guru
- Panduan Rapor Digital
- Panduan Tugas Online
- Panduan Ujian Online
- Panduan Uji Manual Tahap 6


---

<!-- sumber: PANDUAN_AKUN_SISWA.md -->

# Fondasi Akun Siswa SAGU

## Alur
1. Admin mengisi Data Master > Data Siswa seperti biasa.
2. Admin membuka Data Master > Akun Siswa (NIS).
3. Klik Buat akun pada siswa yang dipilih.
4. Sistem membuat akun Firebase Authentication dengan email teknis `<NIS>@siswa.sagu.id`, serta dokumen profil `sagu_users/{uid}` dengan role `siswa`.
5. Kata sandi awal acak ditampilkan satu kali. Admin menyampaikannya langsung kepada siswa.
6. Siswa masuk melalui `login-siswa.html` menggunakan NIS dan kata sandi awal.

## Catatan wajib
- Setelah perubahan `firestore.rules`, publikasikan rules ke Firebase Console sebelum menguji.
- Firebase Authentication harus mengaktifkan Email/Password.
- Domain `siswa.sagu.id` hanya dipakai sebagai email teknis autentikasi; siswa tidak perlu memiliki email tersebut.
- Kata sandi awal tidak disimpan di Firestore. Jika hilang, fitur reset akun perlu dibuat oleh admin.
- Tahap ini baru fondasi login dan dashboard. Akses materi, tugas, ujian, nilai, dan perkembangan belum diimplementasikan.


---

<!-- sumber: PANDUAN_ANALITIK_SEKOLAH.md -->

# Panduan SAGU Tahap 7 — Dashboard Analitik Sekolah

## Fitur
- Ringkasan jumlah siswa dan kelas pada periode aktif.
- Persentase kehadiran berdasarkan catatan presensi efektif; hari libur sekolah dikecualikan.
- Rata-rata nilai per kelas.
- Jumlah pengumpulan tugas, jumlah jawaban ujian, dan status penilaian.
- Monitoring rapor draf, diperiksa, dan diterbitkan.
- Filter satu kelas atau seluruh sekolah, muat ulang data, dan cetak ringkasan.

## File baru
- `ADMIN/laporan/analitik.html`
- `ADMIN/js/analitik.js`
- `ADMIN/css/analitik.css`

## File diperbarui
- `assets/js/sidebar.js`: menambahkan menu Dashboard Analitik pada Admin Sekolah.
- `firestore.rules`: admin sekolah diberi izin baca pada subkoleksi `tugas_online/{id}/pengumpulan` dan `ujian/{id}/jawaban` agar statistik partisipasi dapat dihitung. Izin tulis tidak ditambahkan.

## Cara menggunakan
1. Masuk dengan akun Admin Sekolah.
2. Buka menu Laporan > Dashboard Analitik.
3. Pilih Semua Kelas atau satu kelas.
4. Tekan Muat Analitik.
5. Tekan Muat Ulang untuk membaca ulang data terbaru; tekan Cetak Ringkasan untuk mencetak halaman.

## Definisi perhitungan
- Kehadiran = jumlah catatan berstatus Hadir dibagi seluruh catatan presensi efektif (Hadir, Izin, Sakit, Alpa) pada periode aktif, setelah hari libur dikecualikan.
- Rata-rata nilai per kelas = rata-rata seluruh catatan nilai pada periode aktif untuk kelas tersebut. Ini adalah ringkasan nilai mentah, bukan nilai akhir rapor per siswa.
- Tugas/Ujian terkumpul = jumlah dokumen pada subkoleksi pengumpulan/jawaban untuk tugas/ujian yang cocok dengan periode dan filter kelas.
- Rapor = dokumen rapor periode aktif, dikelompokkan menurut status.

## Catatan performa dan keamanan
- Pembacaan detail subkoleksi dilakukan saat admin menekan Muat Analitik. Banyaknya pembacaan bertambah seiring jumlah tugas dan ujian pada periode aktif.
- Perubahan Firestore Rules harus digabungkan dengan aturan proyek yang sedang digunakan. Jangan menimpa aturan lain.
- Aturan baru hanya menambahkan hak baca untuk admin pada dua subkoleksi; tidak memberi hak tulis atau membuka akses untuk siswa/orang tua.
- Pastikan akun admin memang memiliki role `admin_sekolah` pada dokumen profil pengguna.

## Batas pengujian
Pemeriksaan sintaks JavaScript dan struktur ZIP dilakukan secara lokal. Login, agregasi Firestore, Chart.js dari CDN, dan aturan akses perlu diuji pada proyek Firebase sekolah. Statistik mengikuti konsistensi data yang sudah tersimpan; data lama yang tidak memiliki tahun pelajaran/semester dapat dianggap periode aktif sesuai perilaku DB SAGU.


---

<!-- sumber: PANDUAN_BANK_SOAL.md -->

# SAGU — Tahap 2: Bank Soal Guru

## File yang ditambahkan
- `GURU/ujian/bank-soal.html` — halaman bank soal.
- `GURU/js/bank-soal.js` — formulir, daftar, filter, CRUD, dan pengaitan materi/TP.
- `GURU/css/ujian.css` — gaya responsif modul bank soal.

## File lama yang direvisi
- `assets/js/sidebar.js` — menambahkan menu Ujian & Bank Soal untuk guru.
- `assets/js/firebase-config.js` — bank soal tidak disaring menurut periode, sehingga dapat dipakai ulang pada tahun ajaran berikutnya.
- `firestore.rules` — izin khusus koleksi `sagu_bank_soal`.

## Skema dokumen `sagu_bank_soal`
`guruId`, `guru`, `kelas`, `mapel`, `tingkat`, `semester`, `materiId`, `babNama`, `subNama`, `tpId`, `tpKode`, `tujuan`, `tipe`, `pertanyaan`, `opsi`, `kunci`, `bobot`, `pembahasan`, `aktif`, `ta`, `sem`, `dibuat`, `diperbarui`.

## Hak akses
- Guru hanya dapat membaca dan mengelola soal miliknya sendiri, serta hanya untuk pasangan kelas/mapel yang ditugaskan.
- Admin dapat membaca seluruh bank soal melalui aturan Firestore, tetapi halaman pengelolaan ini saat ini khusus guru.
- Siswa dan orang tua tidak mendapat izin membaca koleksi `sagu_bank_soal`, sehingga kunci jawaban tidak dikirim melalui halaman ini.
- Ujian online harus dibuat pada tahap berikutnya dengan salinan soal yang aman dan aturan akses terpisah; jangan menampilkan kunci jawaban pada dokumen ujian siswa.

## Langkah pemasangan
1. Cadangkan proyek dan ekstrak ZIP ini di atas salinan proyek tahap 1.
2. Periksa `firestore.rules` hasil revisi. Jika proyek Firebase Anda memakai aturan gabungan dengan aplikasi lain, gabungkan blok `sagu_bank_soal` ke aturan yang sedang aktif tanpa menghapus aturan aplikasi lain.
3. Publikasikan Rules melalui Firebase Console > Firestore Database > Rules.
4. Deploy halaman ke hosting.
5. Login sebagai guru yang sudah memiliki penugasan kelas/mapel. Buka menu **Ujian & Bank Soal > Bank Soal**.
6. Buat satu soal percobaan, ubah, lalu hapus untuk memastikan CRUD berjalan.

## Catatan validasi
Pemeriksaan sintaks JavaScript dilakukan dengan Node.js. Pengujian langsung Firebase membutuhkan sesi autentikasi dan Firestore Rules pada proyek Firebase; hasilnya tidak dapat disimpulkan hanya dari pemeriksaan lokal.


---

<!-- sumber: PANDUAN_INTEGRASI_NILAI.md -->

# SAGU Tahap 5 — Integrasi Nilai Akademik

## Fitur
- Nilai tugas online yang sudah diperiksa guru otomatis masuk ke koleksi `sagu_nilai` sebagai jenis **Formatif**.
- Nilai ujian online yang sudah diperiksa guru otomatis masuk ke koleksi `sagu_nilai` sebagai jenis **Sumatif**.
- Nilai tugas dikonversi ke skala 0–100 berdasarkan nilai maksimal tugas. Nilai ujian telah menggunakan skala 0–100.
- ID nilai dibuat deterministik dari periode, kelas, mapel, jenis, label penilaian, dan NIS. Jika guru memperbarui nilai untuk sumber penilaian yang sama, dokumen yang sama diperbarui.
- Rekap Nilai dan Nilai Akhir guru membaca koleksi `sagu_nilai`, sehingga nilai online tampil sebagai kolom penilaian tambahan.
- Halaman Nilai Saya siswa sudah membaca nilai berdasarkan NIS akun dan periode aktif.

## Batasan penting
- Nilai tugas/ujian yang sudah dinilai sebelum Tahap 5 tidak otomatis dimigrasikan. Guru dapat membuka hasil lama dan menyimpan ulang penilaian agar masuk ke koleksi nilai akademik.
- Nilai online ditambahkan sebagai kolom Formatif/Sumatif tersendiri. Sistem tidak otomatis memasukkannya ke bobot akhir, menggantikan UH/STS/SAS, atau menentukan komposisi bobot. Bobot tetap mengikuti konfigurasi penilaian yang berlaku.
- Sumber nilai online dicatat melalui field `sumberOnline`, `sumberId`, dan `judulOnline` untuk penelusuran.
- Periksa dan gabungkan `firestore.rules` sebelum deploy. Jangan menghapus aturan aplikasi lain pada proyek Firebase yang sama.
- Pemeriksaan sintaks dan struktur paket dapat dilakukan lokal; pengujian Firebase nyata dan Firestore Emulator belum dilakukan.

## Pembaruan integrasi nilai (17 Desember 2026)
- Penghubung nilai online tunggal berada di `assets/js/nilai-online.js`; halaman buat/hasil tugas dan ujian memuat file yang sama. `GURU/js/nilai-online.js` hanya shim kompatibilitas dan tidak lagi mendefinisikan ulang API.
- Tugas harus dipetakan ke `Formatif|LM n - TG n`; ujian ke `Sumatif|UH n`, `STS|`, atau `SAS|`. NIS wajib ada dan menjadi kunci pencocokan siswa.
- Dokumen akademik menggunakan ID deterministik yang sama dengan Input Nilai manual (`sid('n', ta, sem, kelas, mapel, jenis, tp, nis)`) di koleksi `nilai`. Metadata sumber online (`sumberOnline`, `sumberId`, `judulOnline`) disimpan untuk pelacakan.
- Pengiriman online ditolak jika periode tugas/ujian (`ta`,`sem`) tidak sama dengan periode pilihan pengguna. Dokumen historis hanya dapat disinkronkan setelah pengguna memilih periode yang sesuai; sistem tidak mengubah periode dokumen sumber.
- Nilai dari sumber lain pada kolom yang sama tidak ditimpa otomatis. Penimpaan hanya melalui aksi kirim ulang dengan konfirmasi.
- `simpanBanyak()` kini mengembalikan dokumen lengkap yang sudah diberi `guruId`, `ta`, `sem`, dan waktu, sehingga cache lokal tidak kehilangan metadata periode setelah penulisan.
- Aturan penerapan remedial dipusatkan pada `terapkanRemedialNilai()` dan digunakan oleh halaman Nilai Akhir serta penyusunan Rapor. Nilai asli tetap tidak diubah; remedial selesai hanya mengganti UH BAB yang sama jika lebih tinggi, maksimal KKTP.
- Uji kontrak tanpa Firebase nyata: `node uji/nilai-integrasi.js`. Uji ini mencakup pemetaan tugas/ujian, satu dokumen deterministik, pembaruan sumber yang sama, pencegahan penimpaan sumber lain, validasi periode, dan aturan remedial.


---

<!-- sumber: PANDUAN_MONITORING_GURU.md -->

# Panduan SAGU Tahap 8 — Manajemen Sekolah dan Monitoring Guru

## Fitur
- Admin melihat daftar akun guru dan ringkasan aktivitas per guru.
- Ringkasan mencakup jumlah penugasan mengajar, jurnal pada rentang tanggal, tugas online, ujian online, serta catatan presensi guru.
- Admin mencatat presensi guru secara manual dengan status Hadir, Izin, Sakit, atau Alpa.
- Satu catatan presensi per guru per tanggal; penyimpanan memakai ID `uid_YYYY-MM-DD`, sehingga pencatatan ulang pada tanggal yang sama memperbarui catatan sebelumnya.
- Riwayat presensi dapat difilter berdasarkan rentang tanggal dan dicetak.

## Menu
Admin Sekolah > Monitoring > Monitoring Guru.

## Sumber data
- Akun: `sagu_users` (role guru).
- Penugasan: `sagu_penugasan`.
- Jurnal: `sagu_jurnal`.
- Tugas online: `sagu_tugas_online`.
- Ujian online: `sagu_ujian`.
- Presensi guru: `sagu_presensiguru`.

## Keamanan
Aturan Firestore proyek ini telah memiliki izin `sagu_presensiguru` untuk admin saja (baca dan tulis). Halaman hanya mengizinkan peran Admin Sekolah. Tetap periksa aturan aktif proyek dan gabungkan perubahan secara hati-hati; jangan mengganti seluruh rules proyek bersama.

## Batasan
- Presensi guru pada tahap ini adalah input manual oleh admin, bukan absensi GPS, biometrik, atau otomatis.
- Ringkasan aktivitas merupakan indikator jumlah data, bukan penilaian kinerja formal atau evaluasi kualitas mengajar.
- Penghitungan jurnal mengikuti rentang tanggal; daftar penugasan/tugas/ujian menunjukkan data yang tersimpan untuk periode aktif sesuai metadata.
- Pengujian autentikasi dan Firestore langsung harus dilakukan pada proyek sekolah. Tidak tersedia kredensial uji maupun Firebase Emulator di lingkungan pengembangan.


---

<!-- sumber: PANDUAN_RAPOR_DIGITAL.md -->

# Panduan SAGU Tahap 6 — Rapor Digital

## Fitur
- Siswa dapat melihat rapor yang telah diterbitkan admin sekolah pada menu Akademik > Rapor Digital.
- Orang tua/wali murid dapat memilih anak (jika lebih dari satu) dan melihat rapor yang telah diterbitkan.
- Pengguna dapat mencetak rapor atau memilih Simpan sebagai PDF melalui dialog cetak browser.
- Rapor draf dan diperiksa tidak ditampilkan kepada siswa/orang tua.
- Data rapor tetap berasal dari alur yang sudah ada: wali kelas menyusun dan memeriksa, admin menerbitkan.

## File baru
- `SISWA/akademik/rapor.html`
- `SISWA/js/rapor-digital.js`
- `ORANGTUA/akademik/rapor.html`

## File yang diperbarui
- `assets/js/sidebar.js` — menambahkan tautan Rapor Digital untuk siswa dan orang tua.
- `firestore.rules` — siswa dapat membaca dokumen rapor miliknya jika status `terbit`. Akses orang tua tetap dibatasi melalui `anakNis`.

## Alur penggunaan
1. Guru wali kelas menyusun rapor dari nilai dan presensi.
2. Wali kelas melengkapi sikap/catatan dan menandai rapor `diperiksa`.
3. Admin membuka Akademik > Rapor (Penerbitan), lalu menerbitkan rapor.
4. Siswa membuka menu Rapor Digital; orang tua membuka menu Anak Saya > Rapor Digital Anak.
5. Pilih periode dan tekan Cetak / Simpan PDF.

## Penerapan
Cadangkan `firestore.rules` lama, lalu gabungkan perubahan akses `sagu_rapor` dengan aturan aktif proyek Firebase. Jangan mengganti aturan lain yang digunakan aplikasi. Deploy rules setelah pemeriksaan. Halaman memakai `where('nis','==',...)` dan `where('status','==','terbit')` agar sesuai dengan aturan keamanan Firestore.

## Batas pengujian
Pemeriksaan sintaks JavaScript dan struktur ZIP dapat dilakukan lokal. Pengujian login multi-peran, pembacaan Firestore Rules, dan cetak PDF harus dilakukan pada proyek Firebase sekolah karena kredensial serta data sekolah tidak tersedia di lingkungan pengembangan.


---

<!-- sumber: PANDUAN_TUGAS_ONLINE.md -->

# Panduan Penugasan Online SAGU — Tahap 4

## Alur guru
1. Masuk menggunakan akun guru.
2. Buka menu **Penugasan Online → Buat Tugas**.
3. Isi judul, kelas/mapel yang memang ditugaskan kepada akun, petunjuk, batas pengumpulan, nilai maksimal, dan tautan bahan bila ada.
4. Simpan sebagai draf. Periksa pada **Daftar Tugas**, lalu pilih **Terbitkan** agar siswa di kelas tersebut dapat melihatnya.
5. Buka **Pengumpulan & Nilai** untuk memeriksa jawaban, membuka tautan berkas siswa, memberi nilai, dan menulis umpan balik.

## Alur siswa
1. Masuk memakai akun siswa yang dibuat admin berdasarkan NIS.
2. Buka menu **Aktivitas → Tugas**.
3. Pilih tugas, baca petunjuk dan batas waktu.
4. Isi jawaban teks dan/atau tautan berkas (misalnya tautan Google Drive yang dapat diakses guru), lalu kumpulkan.
5. Buka kembali tugas untuk melihat status, nilai, dan umpan balik guru.

## Batasan tahap ini
- Pengiriman jawaban mendukung teks dan tautan berkas. Upload file langsung belum dibuat; siswa dapat mengunggah ke penyimpanan sekolah yang disetujui dan menempel tautannya.
- Siswa hanya dapat mengumpulkan atau memperbarui jawaban sampai batas waktu. Jawaban yang sudah dinilai tidak dapat diubah siswa.
- Guru hanya dapat membuat tugas pada pasangan kelas dan mapel yang ditetapkan admin.
- Nilai tugas tersimpan pada dokumen pengumpulan tugas. Integrasi otomatis ke koleksi `sagu_nilai` belum dilakukan karena skema bobot/komponen nilai sekolah perlu ditetapkan terlebih dahulu.
- Aturan Firestore harus digabungkan dengan aturan proyek yang sudah ada, bukan mengganti aturan aplikasi lain. Simpan salinan aturan lama sebelum menerapkan perubahan.

## Firestore
Koleksi baru: `sagu_tugas_online/{tugasId}`.
Subkoleksi pengumpulan: `sagu_tugas_online/{tugasId}/pengumpulan/{nis}`.
Pertanyaan tugas disimpan pada dokumen tugas, sedangkan jawaban siswa dipisahkan per NIS. Rules membatasi daftar tugas siswa ke kelasnya dan dokumen pengumpulan siswa ke NIS miliknya.


---

<!-- sumber: PANDUAN_UJIAN_ONLINE.md -->

# Panduan Ujian Online SAGU — Tahap 3

## Alur guru
1. Pastikan soal sudah dibuat dan aktif pada menu Bank Soal.
2. Buka Ujian & Bank Soal → Buat Ujian.
3. Pilih kelas/mapel, jadwal mulai-selesai, durasi, lalu centang soal yang akan dipakai.
4. Simpan sebagai draf. Buka Daftar Ujian lalu Terbitkan saat siap.
5. Buka Hasil Ujian untuk memeriksa jawaban siswa. Pilihan ganda dikoreksi pada halaman guru menggunakan kunci privat; uraian dinilai manual.

## Alur siswa
1. Masuk dengan akun NIS.
2. Buka menu Ujian. Ujian tampil jika sudah diterbitkan dan kelasnya cocok.
3. Kerjakan saat rentang jadwal aktif. Jawaban disimpan otomatis setiap 20 detik.
4. Klik Kumpulkan Jawaban. Setelah terkumpul, siswa tidak dapat mengubah jawaban.
5. Nilai tampil setelah guru menyimpan penilaian.

## Struktur data
- `sagu_ujian`: metadata ujian dan jadwal.
- `sagu_ujian/{id}/soal`: snapshot pertanyaan dan opsi tanpa kunci.
- `sagu_ujian/{id}/kunci/privat`: kunci jawaban yang hanya dapat dibaca guru pemilik/admin.
- `sagu_ujian/{id}/jawaban/{nis}`: jawaban siswa dan hasil penilaian.

## Keamanan dan batasan tahap ini
- Kunci jawaban dipisahkan dari pertanyaan publik; rules membatasi baca kunci kepada guru pemilik/admin.
- Rules membatasi siswa ke ujian terbit untuk kelasnya sendiri dan dokumen jawaban dengan ID NIS miliknya.
- Jadwal dan batas akhir diperiksa di aplikasi serta rules. Durasi ujian diperiksa pada browser; untuk penegakan durasi yang benar-benar anti-manipulasi perlu Cloud Functions/server timestamp dan backend tepercaya.
- Koreksi pilihan ganda dilakukan di halaman guru (bukan browser siswa). Hasil belum otomatis ditulis ke `sagu_nilai`, karena kebijakan pembobotan nilai ujian perlu ditetapkan terlebih dahulu.
- Uji rules di Firebase Emulator dan lakukan akun uji guru/siswa sebelum dipakai pada ujian sungguhan.

## Penerapan
Cadangkan rules yang sedang aktif. Gabungkan aturan `firestore.rules` tahap ini ke rules proyek Firebase tanpa menghapus aturan aplikasi lain, lalu deploy dan uji. Jangan menimpa rules produksi tanpa pemeriksaan.


---

<!-- sumber: PANDUAN_UJI_MANUAL_TAHAP_6.md -->

# Panduan Uji Manual SAGU — Tahap 6 (Cache dan Uji Menyeluruh)

## Persiapan aman

1. Jalankan pengujian pada proyek Firebase uji/staging, bukan data sekolah aktif.
2. Pastikan `firestore.rules` Tahap 5 sudah dipublikasikan pada proyek uji.
3. Siapkan akun admin, guru, siswa, dan orang tua uji dengan data yang dapat dipulihkan.
4. Unduh cadangan sebelum menguji migrasi NIS. Fitur migrasi menolak proses jika cadangan lokal lebih lama dari satu jam.
5. Catat jumlah dokumen dan identitas data uji sebelum memulai. Jangan menggunakan NIS asli untuk uji migrasi.

## Daftar uji

| Kode | Langkah | Hasil yang diharapkan |
|---|---|---|
| A | Tambahkan satu guru melalui **Data Guru → Tambah guru manual**. Tambahkan guru uji lain melalui impor Excel/CSV dengan kolom Nama, NIP, dan HP. Bandingkan dokumen hasil dengan data masukan. | Kedua jalur memakai `GuruUmum.terapkan()` dan `GuruUmum.simpan()`. Field hasilnya konsisten. Guru dengan NIP memakai ID dokumen dari NIP; guru tanpa NIP boleh memiliki ID acak. |
| A2 | Tambahkan siswa uji secara manual dan siswa uji lain melalui impor Excel/CSV. Bandingkan field NIS, nama, kelas, JK, agama, No. KK, dan HP. | Kedua jalur memakai `SiswaUmum.terapkan()` dan `SiswaUmum.simpan()`. Hasil normalisasi dan struktur dokumen sama. Indeks KK ikut disinkronkan. |
| B | Impor ulang berkas guru yang sama tanpa mengubah isinya. Ulangi untuk berkas siswa. | Tidak ada batch penulisan baru. Guru ditandai sudah sesuai; siswa menampilkan tidak ada penulisan. |
| C | Siapkan guru lama dengan ID dokumen acak, tanpa NIP, tetapi memiliki `uid`, `aktif`, email, dan username. Impor baris dengan nama yang sama serta NIP baru. | Dokumen lama dipindahkan ke ID NIP, bukan dibuat sebagai guru kedua. Field `uid`, `aktif`, email, dan username tetap utuh. `sagu_users/{uid}.guruDocId` berubah ke ID dokumen baru. |
| D | Siapkan guru dengan NIP lama, lalu impor berkas yang memuat nama sama dan NIP baru. | Kotak konfirmasi impor menampilkan perubahan NIP dengan format NIP lama → NIP baru. Jika dibatalkan, tidak ada penulisan. Jika disetujui, dokumen dipindahkan dan akun tetap terhubung. |
| E | Masuk sebagai guru uji. Ubah nama, NIP, dan HP di Profil Saya, lalu simpan. Muat ulang halaman Data Guru, Akun Guru, dan Data Kelas sebagai admin. | `sagu_users` dan dokumen `sagu_guru` milik guru terbarui. Penugasan dan nama wali kelas mengikuti nama baru setelah sinkronisasi admin. Email login dan UID tidak berubah. |
| F | Masuk sebagai siswa uji. Ubah nama dan HP di Profil Saya. Kemudian buka Dashboard/Data Siswa sebagai admin agar antrean profil diproses. | Data master `sagu_siswa` dan akun `sagu_users` siswa terbarui. Catatan presensi, nilai, catatan, pelanggaran, remedial, pengayaan, penugasan wali siswa, serta salinan anak pada akun orang tua ikut diperbarui sesuai aturan rambat. Snapshot kelas pada catatan lama tetap dipertahankan. |
| G | Masuk sebagai orang tua uji. Ubah nama/HP orang tua dan HP anak pada halaman Profil Saya. Muat ulang halaman profil dan periksa dari akun admin. | Nama/HP akun orang tua tersimpan pada `sagu_users`; HP anak tersimpan pada `sagu_siswa`; salinan anak pada akun orang tua tetap konsisten. Email login tidak berubah. |
| H | Masuk sebagai siswa uji dan ajukan koreksi kelas disertai alasan. Masuk sebagai admin, buka **Pengaturan → Permintaan Koreksi**, lalu setujui dengan catatan. | Status pemohon berubah menjadi disetujui. Kelas siswa diperbarui, riwayat kelas lama tercatat, indeks KK dan penugasan wali siswa/akun orang tua disinkronkan. Catatan akademik lama tetap menyimpan snapshot kelas saat dicatat. |
| I | Ajukan koreksi No. KK untuk siswa uji. Setujui sebagai admin. | No. KK pada data siswa berubah dan indeks `sagu_kk` disinkronkan: entri lama dilepas dan entri baru ditambahkan sesuai data siswa. |
| J | Unduh cadangan, lalu ajukan koreksi NIS. Setujui sebagai admin dalam waktu satu jam. Periksa presensi, nilai, catatan, pelanggaran, remedial, pengayaan, presensi siswa, penugasan wali siswa, akun siswa, akun orang tua, indeks KK, dan dokumen master. | Aplikasi menampilkan jumlah dokumen terdampak sebelum konfirmasi. Semua referensi NIS terkait berubah; dokumen master berpindah dari NIS lama ke NIS baru. Penugasan selain `wali_siswa` tidak diubah. |
| K | Ulangi persetujuan migrasi NIS yang sudah selesai, lalu coba migrasi lain tanpa cadangan atau dengan cadangan lebih dari satu jam. | Persetujuan yang sama dikenali sebagai sudah dipindahkan dan tidak membuat duplikasi. Migrasi tanpa cadangan terbaru ditolak sebelum penulisan. |
| L | Dengan akun siswa/orang tua/guru, coba ubah field terlarang seperti role, email, UID, aktif, guruDocId, NIS, atau anakNis pada dokumen akun. Ulangi pengujian akses dokumen milik pengguna lain. | Firestore Rules menolak perubahan yang tidak diizinkan. Pengguna hanya dapat mengubah field profil yang sesuai perannya. Admin dapat meninjau permintaan koreksi. |

## Pemeriksaan cache yang perlu diamati

- Buka Data Guru, lalu ubah data guru melalui impor/profil. Buka kembali daftar guru; data terbaru harus muncul tanpa harus menunggu TTL lima menit.
- Buka daftar siswa kelas VII A, lalu ubah siswa melalui manual/impor/profil/koreksi. Daftar kelas harus menampilkan data terbaru.
- Jalankan pemroses antrean profil. Setelah selesai, daftar siswa, guru, kelas, opsi guru, dan opsi kelas harus memuat data baru.
- Penulisan dokumen tunggal maupun `batch.commit()` harus membatalkan cache koleksi yang terdampak.

## Batas uji otomatis

Pengujian otomatis memakai Firestore tiruan dan pemeriksaan statis. Uji manual di atas tetap perlu dilakukan pada Firebase staging karena pengujian lokal tidak membuktikan bahwa Rules yang sudah dipublikasikan, indeks Firestore, akun autentikasi, dan konfigurasi produksi bekerja bersama secara nyata.
