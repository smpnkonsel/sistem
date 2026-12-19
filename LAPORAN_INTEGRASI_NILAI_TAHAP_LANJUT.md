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
