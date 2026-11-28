/* =====================================================
   BANTUAN — tombol "Bantuan" di bilah atas.
   Isi: penjelasan aplikasi, fungsi tiap bagian, dan cara menambah/mengisi data di tiap halaman.
   Untuk memperbarui teks bantuan, ubah objek BANTUAN di bawah (satu tempat untuk semua peran).
   Format: bagian -> {t: judul bagian, f: fungsi bagian, h: [ {n: nama halaman, f: fungsinya, c: [langkah cara mengisi]} ]}
===================================================== */
const BANTUAN={
umum:{
 t:'Tentang aplikasi',
 p:['Aplikasi sekolah terpadu untuk mengelola data sekolah, pembelajaran, penilaian, pembinaan siswa, dan komunikasi dengan orang tua. Data tersimpan di Firebase (Firestore) dan tampil sesuai peran pengguna.',
 'Tiga peran: <b>Admin Sekolah</b> (mengelola semua data), <b>Guru</b> (mengisi pembelajaran, presensi, nilai, pembinaan; menu Wali Kelas dan Wali Siswa muncul otomatis sesuai penugasan admin), dan <b>Orang Tua Siswa</b> (memantau anak: kehadiran, pelanggaran, jadwal, pesan, dan surat).',
 'Tahun pelajaran dan semester di bilah atas memilih periode data yang ditampilkan. Mode gelap/terang bisa diubah dengan tombol di bilah atas; tampilan umum (warna, gaya) diatur admin di Pengaturan Aplikasi.',
 '<b>Urutan mengisi data (admin):</b> Profil Sekolah &rarr; Data Kelas &rarr; Data Mapel &rarr; Data Siswa (impor Excel) &rarr; Data Guru (impor) &rarr; Akun Guru (Aktifkan) &rarr; Penugasan Guru (Terpadu) &rarr; Jadwal Pelajaran &rarr; Akun Orang Tua.']},
admin:{
'dashboard':{t:'Dashboard',f:'Ringkasan sekolah: jumlah guru/siswa/kelas, kehadiran, rata-rata nilai, ketuntasan, jurnal terbaru, dan peringatan siswa.',h:[
 {n:'Dashboard Sekolah',f:'Membuka dasbor akan menyinkronkan kelas dari Data Siswa dan hak akses guru secara otomatis.',c:['Buka dasbor setiap selesai mengubah penugasan guru atau wali kelas agar menu guru ikut berubah.']}]},
'data-master':{t:'Data Master',f:'Data dasar sekolah yang dipakai semua menu lain.',h:[
 {n:'Data Guru',f:'Daftar guru. Dipakai untuk Akun Guru, Penugasan, dan Jadwal.',c:['Tambah satu guru: klik <b>Tambah data</b>, isi nama, NIP, No. HP, Simpan.','Tambah banyak: klik <b>Unduh templat Excel</b>, isi kolom Nama lengkap, NIP, No. HP, lalu <b>Impor Excel/CSV</b>.','Setelah data masuk, buka Pengaturan &gt; Akun Guru dan klik Aktifkan agar guru bisa masuk.']},
 {n:'Data Siswa',f:'Daftar siswa per kelas. Kelas baru otomatis terbentuk dari kolom Kelas.',c:['Tambah manual: <b>Tambah data</b>, isi NIS/NISN (angka 4-20 digit), nama, kelas, L/P, agama, No HP orang tua.','Impor banyak: <b>Unduh templat Excel</b>, isi, lalu <b>Impor Excel/CSV</b>. NIS yang sudah ada diperbarui, bukan digandakan.','Mengubah nama/kelas siswa otomatis memperbarui catatan nilai, presensi, dan lainnya.']},
 {n:'Data Kelas',f:'Daftar kelas, jumlah siswa, jam per minggu, dan wali kelas.',c:['Ketik nama kelas (mis. VII A) lalu <b>Tambah kelas</b>, atau biarkan terbentuk otomatis dari Data Siswa.','Klik <b>Lihat siswa</b> untuk melihat siswa di kelas tersebut.','Pilih wali kelas dari daftar guru (akun guru harus sudah aktif).']},
 {n:'Data Mapel',f:'Tiga jenis: Mata Pelajaran, Kokurikuler, dan Ekstrakurikuler.',c:['Klik <b>Tambah data</b>, pilih Jenis, isi nama.','KKTP dan bobot (formatif/sumatif/ujian, jumlahnya 100%) adalah nilai bawaan; guru dapat mengaturnya per tingkat di menu Mata Pelajaran akunnya.']},
 {n:'Penugasan Guru (Terpadu)',f:'Satu layar per guru: A. Mengajar, B. Wali kelas, C. Wali siswa.',c:['Pilih guru. <b>A</b>: centang mapel pada tiap kelas lalu Simpan. <b>B</b>: centang kelas yang diwalikan. <b>C</b>: cari siswa dengan nama atau NIS, centang, Simpan.','Menu Mengajar/Wali Kelas/Wali Siswa di akun guru muncul sesuai penugasan ini.']},
 {n:'Daftar Penugasan Mengajar / Penugasan Wali Siswa',f:'Tampilan daftar dan pengelolaan terpisah dari layar terpadu.',c:['Dipakai untuk menambah atau menghapus satu per satu.']}]},
'akademik':{t:'Akademik',f:'Jadwal, kalender, dan penerbitan rapor.',h:[
 {n:'Jadwal Pelajaran',f:'Jadwal mingguan tiap kelas. Dipakai guru saat input presensi.',c:['Klik <b>Tambah banyak</b>, pilih hari, lalu isi baris: jam, kelas (boleh banyak), mapel, guru. Tambah baris sesuai kebutuhan, lalu Simpan semua.','Guru terisi otomatis bila kelas+mapel sudah ditugaskan. Aplikasi memberi peringatan bila guru bentrok jam.']},
 {n:'Kalender Akademik',f:'Hari efektif, libur, ujian, dan kegiatan. Hari libur tidak dihitung dalam presensi.',c:['<b>Tambah data</b>, isi tanggal mulai (dan sampai bila rentang), jenis, keterangan.']},
 {n:'Rapor (Penerbitan)',f:'Menerbitkan rapor yang sudah diperiksa wali kelas.',c:['Pilih kelas, klik <b>Terbitkan yang sudah diperiksa</b>. Gunakan Tarik ke draf bila perlu koreksi.']}]},
'monitoring':{t:'Monitoring',f:'Memantau pengisian data oleh guru (hanya melihat).',h:[
 {n:'Monitoring Nilai',f:'Nilai tiap siswa per mapel: formatif (tugas tiap bab), sumatif (ulangan tiap bab), STS, SAS, dan praktik.',c:['Pilih kelas dan mapel (atau Semua mapel), lalu Tampilkan.']},
 {n:'Monitoring Jurnal',f:'Jurnal mengajar dan jurnal kelas yang diisi guru.',c:['Pilih tab, saring kelas/guru/tanggal.']},
 {n:'Monitoring RCHK',f:'Kemajuan Catatan Harian Kelas (7 kebiasaan) yang diisi wali siswa.',c:['Pilih kelas dan tampilan (bulan/semester/tahun).']}]},
'laporan':{t:'Laporan',f:'Rekap resmi untuk dicetak atau diunduh.',h:[
 {n:'Leger Nilai',f:'Rekap nilai akhir semua mapel per siswa beserta keputusan naik/tidak naik.',c:['Pilih kelas &rarr; Tampilkan &rarr; Unduh Excel/CSV atau Cetak. Aturan naik kelas diatur di Pengaturan Aplikasi.']},
 {n:'Rekap Presensi',f:'Rekap kehadiran per kelas/bulan.',c:['Pilih kelas, mapel (opsional), bulan.']},
 {n:'Laporan Siswa',f:'Data pelanggaran siswa yang dicatat semua guru beserta total poinnya.',c:['Saring kelas/siswa/tanggal. Siswa yang melewati batas poin diberi tanda.']},
 {n:'Grafik Sekolah',f:'Grafik nilai, kehadiran, dan ketuntasan.',c:['Pilih kelas (atau semua) lalu Tampilkan.']}]},
'komunikasi':{t:'Komunikasi',f:'Pesan dan surat untuk orang tua.',h:[
 {n:'Notifikasi',f:'Daftar pesan yang dikirim guru, dan pengiriman pesan oleh admin sebagai Kepala Sekolah.',c:['Saring menurut kelas. Klik <b>Kirim notifikasi</b>, pilih tujuan (semua / kelas / siswa tertentu), tulis pesan. Orang tua melihatnya di aplikasi; tombol WA membuka WhatsApp.']},
 {n:'Surat',f:'Membuat surat resmi (panggilan, pemberitahuan, dll.) untuk banyak siswa sekaligus.',c:['Pilih jenis surat, kelas, centang siswa (boleh banyak), isi tanggal/perihal, <b>Buat surat</b>. Edit bila perlu, lalu <b>Cetak semua</b> atau <b>Kirim ke orang tua</b>.']}]},
'pengaturan':{t:'Pengaturan',f:'Profil, akun, dan pengendalian aplikasi.',h:[
 {n:'Profil Saya',f:'Data dan foto admin, ganti kata sandi.',c:['Foto memakai tautan Google Drive (akses "Siapa saja yang memiliki link").']},
 {n:'Profil Sekolah',f:'Empat bagian: identitas sekolah, identitas kepala sekolah, kop surat, tahun ajaran aktif.',c:['Isi tiap bagian lalu klik Simpan pada bagian itu. Logo/TTD/stempel memakai tautan Google Drive.','Bagian 4 menentukan periode aktif seluruh pengguna, batas kehadiran, dan batas poin pelanggaran.']},
 {n:'Akun Guru',f:'Mengaktifkan atau menonaktifkan akun login guru.',c:['Klik <b>Aktifkan</b>: username dan sandi awal dibuat otomatis dan ditampilkan.']},
 {n:'Akun Orang Tua',f:'Akun orang tua siswa: dibuat admin atau mendaftar sendiri.',c:['Buat akun: isi nama orang tua, pilih kelas, centang anak, Simpan. Catat email dan sandi yang muncul (hanya tampil sekali).','Pendaftaran mandiri: orang tua mengisi NIS dan nama anak di halaman masuk; sistem mencocokkan dengan Data Siswa. Yang belum cocok menunggu persetujuan di daftar Pendaftaran.','<b>Reset sandi</b>: akun dengan email asli menerima tautan reset; akun buatan admin diberi kredensial baru.']},
 {n:'Pengaturan Aplikasi',f:'Mode warna, aksen, gaya tampilan, dan pengendali sistem.',c:['Ubah tampilan lalu Simpan; berlaku untuk semua pengguna.','Kendali: pendaftaran orang tua mandiri, izin guru mengubah KKTP, kunci input nilai/presensi, aturan naik kelas.']},
 {n:'Pemeliharaan Data',f:'Merapikan data dan membuat cadangan.',c:['Lengkapi NIS data lama, sinkron kelas & hak akses, unduh cadangan JSON.']}]}
},
guru:{
'pembelajaran':{t:'Pembelajaran',f:'Kelas, mapel, materi, tujuan pembelajaran, dan jurnal.',h:[
 {n:'Kelas yang Diampu',f:'Kelas dan mapel sesuai penugasan admin (satu penugasan = satu baris).',c:['Hanya melihat. Hubungi admin bila ada yang kurang.']},
 {n:'Mata Pelajaran',f:'Mapel yang Anda ampu, serta KKTP dan bobot nilai per tingkat (VII/VIII/IX).',c:['Isi KKTP, bobot formatif, sumatif, ujian (jumlah 100%) untuk tiap tingkat, lalu Simpan.']},
 {n:'Materi',f:'Daftar bab dan subbab (materi ajar) per mapel dan tingkat.',c:['<b>Tambah materi</b>: pilih mapel, tingkat, isi nomor & nama bab, lalu tambahkan banyak subbab sekaligus (satu baris satu subbab, boleh ditempel dari daftar) dengan keterangannya, Simpan.']},
 {n:'Tujuan Pembelajaran',f:'Tujuan pembelajaran per subbab, diambil dari halaman Materi.',c:['Pilih mapel, tingkat, bab. Pada tiap subbab ketik beberapa tujuan (satu baris satu tujuan), Simpan.']},
 {n:'Jurnal',f:'Dua jurnal: Jurnal Guru Mengajar dan Jurnal Kelas.',c:['Pilih tab, klik <b>Tambah</b>, isi tanggal, kelas, mapel, materi, kegiatan; Jurnal Kelas juga kendala dan tindak lanjut.']}]},
'presensi':{t:'Presensi',f:'Kehadiran siswa per pertemuan.',h:[
 {n:'Input Presensi',f:'Mengisi kehadiran sesuai jadwal.',c:['Pilih tanggal; jadwal Anda pada hari itu muncul, klik salah satu, tandai status siswa, Simpan.']},
 {n:'Rekap / Riwayat',f:'Rekap bulanan dan riwayat pengisian.',c:['Pilih kelas, mapel, bulan.']}]},
'penilaian':{t:'Penilaian',f:'Nilai formatif, sumatif, STS, SAS, dan praktik.',h:[
 {n:'Input Nilai',f:'Mengisi nilai satu kelas sekaligus.',c:['Pilih kelas, mapel, jenis. Untuk formatif/sumatif pilih bab. Isi nilai 0-100, Simpan. Nilai di bawah KKTP berwarna merah.']},
 {n:'Rekap Nilai / Nilai Akhir / Ketuntasan',f:'Ringkasan nilai berbobot dan ketuntasan.',c:['Bobot dan KKTP mengikuti pengaturan di menu Mata Pelajaran.']}]},
'pembinaan':{t:'Pembinaan',f:'Pelanggaran, sikap, remedial, dan pengayaan.',h:[
 {n:'Pelanggaran / Catatan Sikap / Remedial / Pengayaan',f:'Catatan pembinaan siswa pada kelas Anda.',c:['<b>Tambah data</b>, pilih kelas lalu siswa, isi keterangan.','Pelanggaran terlihat oleh admin dan orang tua siswa.']}]},
'komunikasi':{t:'Komunikasi',f:'Mengirim pesan ke orang tua siswa kelas Anda.',h:[
 {n:'Notifikasi Orang Tua',f:'Pesan singkat untuk orang tua; tampil di aplikasi orang tua dan di Monitoring admin.',c:['<b>Kirim notifikasi</b>, pilih kelas dan siswa (boleh banyak), tulis pesan.']}]},
'walikelas':{t:'Wali Kelas',f:'Muncul bila admin menetapkan Anda sebagai wali kelas.',h:[
 {n:'Dashboard Kelas, Rekap, Laporan',f:'Memantau kehadiran, nilai, dan perkembangan siswa kelas.',c:['Data nilai berasal dari guru mapel (tidak bisa diubah di sini).']},
 {n:'Kemajuan RCHK Kelas',f:'Melihat kemajuan RCHK. Pengisian dilakukan wali siswa.',c:['Pilih tampilan bulan/semester/tahun.']},
 {n:'Pengolahan & Cetak Rapor',f:'Menyusun rapor dari nilai semua guru.',c:['Susun dari data &rarr; isi sikap & catatan &rarr; Tandai diperiksa &rarr; admin menerbitkan.']}]},
'walisiswa':{t:'Wali Siswa',f:'Muncul bila admin menugaskan siswa binaan kepada Anda.',h:[
 {n:'Siswa Binaan',f:'Daftar siswa binaan sesuai Penugasan Terpadu.',c:['Hanya melihat.']},
 {n:'Isi RCHK',f:'Mengisi 7 Kebiasaan Anak Indonesia Hebat setiap hari.',c:['Pilih bulan dan tanggal, centang kebiasaan yang dilakukan tiap siswa, Simpan. Tersedia juga isian jumlah hari bulanan.']},
 {n:'Rekap Harian / Bulan / Tahun',f:'Rekap otomatis dari isian harian.',c:['Pilih bulan atau tampilan tahun; dapat dicetak.']},
 {n:'Pembinaan & Laporan',f:'Catatan konsultasi dan laporan pendampingan siswa binaan.',c:['<b>Tambah data</b> pada Pembinaan.']}]},
'laporan':{t:'Laporan',f:'Leger nilai, rekap presensi, laporan siswa, grafik.',h:[
 {n:'Leger Nilai',f:'Rekap nilai akhir mapel yang Anda ampu; dapat diunduh.',c:['Pilih kelas, Tampilkan, Unduh/Cetak.']}]},
'pengaturan':{t:'Pengaturan',f:'Profil dan kata sandi.',h:[
 {n:'Profil Saya',f:'Foto (tautan Google Drive), No. HP, ganti sandi.',c:['Nama dan NIP diubah oleh admin.']}]}
},
ortu:{
'anak-saya':{t:'Anak Saya',f:'Memantau anak Anda.',h:[
 {n:'Profil Anak',f:'Data anak dan wali kelas.',c:['Bila punya lebih dari satu anak, semuanya tampil.']},
 {n:'Kehadiran',f:'Rekap dan riwayat kehadiran.',c:['Pilih anak lalu lihat riwayatnya.']},
 {n:'Pelanggaran',f:'Catatan pelanggaran dari guru beserta total poinnya.',c:['Muncul hanya bila anak mendapat catatan pelanggaran.']},
 {n:'Jadwal & Informasi',f:'Jadwal pelajaran, kalender sekolah, pesan, dan surat dari sekolah.',c:['Klik surat untuk membuka dan mencetaknya.']}]},
'pengaturan':{t:'Pengaturan',f:'Profil dan kata sandi.',h:[
 {n:'Profil Saya',f:'Ubah No. HP, foto, dan kata sandi.',c:['Lupa sandi: hubungi admin sekolah atau pakai tautan reset yang dikirim ke email Anda.']}]}
}};

function bagianBantuan(){const p=location.pathname,r=ME&&ME.role=='admin_sekolah'?'admin':ME&&ME.role=='wali_murid'?'ortu':'guru',m=p.match(/\/(?:ADMIN|GURU|ORANGTUA)\/([^/]+)\//);
 return{r,k:m?m[1]:'dashboard'}}
function bukaBantuan(){
 const {r,k}=bagianBantuan(),U=BANTUAN.umum,D=BANTUAN[r],keys=Object.keys(D);
 const kb=D[k]?k:keys[0],ee=esc;
 const html=`<div class="bt-head"><h2>Bantuan</h2><button class=btn2 id=bt-x>Tutup</button></div>
 <div class="bt-umum"><h3>${U.t}</h3>${U.p.map(x=>`<p>${x}</p>`).join('')}</div>
 <h3 style="margin:16px 0 8px">Penjelasan per bagian</h3>
 ${keys.map(key=>{const b=D[key];return`<details class="bt-bag"${key==kb?' open':''}><summary>${ee(b.t)}${key==kb?' <small>(bagian yang sedang dibuka)</small>':''}</summary><p>${b.f}</p>${b.h.map(h=>`<div class="bt-hal"><b>${h.n}</b><p>${h.f}</p><ol>${h.c.map(c=>`<li>${c}</li>`).join('')}</ol></div>`).join('')}</details>`}).join('')}`;
 const m=bukaModal(html,820);m.querySelector('#bt-x').onclick=()=>m.hidden=true}
