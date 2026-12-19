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
