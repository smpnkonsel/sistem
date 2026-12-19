# INSTRUKSI WAJIB OPTIMASI FIREBASE FIRESTORE

Saat membuat, memperbaiki, atau mengembangkan website/aplikasi yang menggunakan Firebase Cloud Firestore, WAJIB mengutamakan efisiensi penggunaan kuota Firebase, khususnya READS, WRITES, dan DELETES.
Terapkan ketentuan berikut:

## 1. Optimasi Reads (Prioritas Utama)
* Hindari membaca dokumen Firestore secara berulang.
* Jangan menjalankan getDocs() berkali-kali untuk data yang sama.
* Gunakan cache lokal (memori/sessionStorage) jika sesuai dan aman.
* Terapkan sistem pemuatan data hanya ketika benar-benar diperlukan (lazy loading).
* Gunakan pagination atau limit() untuk data berjumlah besar.
* Hindari mengambil seluruh koleksi jika hanya membutuhkan sebagian data.
* Jangan memuat ulang seluruh data ketika pengguna berpindah tab.
* Gunakan kembali data yang sudah berhasil dimuat selama masih valid.

## 2. Optimasi Snapshot Listener
* Hindari penggunaan onSnapshot() jika tidak membutuhkan pembaruan secara real-time.
* Jika menggunakan onSnapshot(), pastikan hanya ada satu listener untuk setiap kebutuhan data.
* Simpan fungsi unsubscribe dan hentikan listener ketika halaman atau komponen tidak lagi digunakan.
* Jangan memasang listener berulang kali setiap tombol diklik atau tab dibuka.

## 3. Optimasi Writes dan Deletes
* Hindari penyimpanan data berulang tanpa perubahan.
* Periksa apakah data benar-benar berubah sebelum melakukan updateDoc().
* Jangan menghapus dan membuat ulang data jika cukup memperbarui dokumen.
* Hindari operasi Firestore yang tidak diperlukan.

## 4. Optimasi Struktur Kode
* Gunakan fungsi pemuatan data yang terpusat.
* Pisahkan fungsi membaca, menambah, mengedit, dan menghapus data.
* Hindari pemanggilan fungsi pemuatan data secara bertumpuk.
* Jangan membuat query yang sama di beberapa bagian kode tanpa alasan.
* Gunakan modular Firebase SDK sesuai versi proyek yang sudah ada.

## 5. Keamanan dan Integritas Data
* Jangan mengubah atau menghapus struktur koleksi dan dokumen Firestore yang sudah ada tanpa persetujuan.
* Jangan menghilangkan fitur yang sudah berjalan.
* Jangan mengubah konfigurasi Firebase sembarangan.
* Jangan menonaktifkan Firestore Security Rules demi menghemat kuota.
* Pastikan data tetap tersimpan dengan benar dan tidak hilang.
* Cache harus memiliki mekanisme pembaruan agar data tidak kedaluwarsa terlalu lama.

## 6. Ketentuan Hasil Akhir
* Pertahankan desain, tampilan, responsivitas, dan seluruh fungsi website.
* Pastikan semua tombol Tambah, Edit, Hapus, dan Muat Ulang tetap berfungsi.
* Hindari duplikasi event listener dan pemanggilan fungsi.
* Berikan kode lengkap yang sudah dioptimalkan, bukan hanya potongan kode.
* Jangan mengorbankan keakuratan data demi mengurangi penggunaan kuota.

## 7. Audit Sebelum Menyelesaikan
Sebelum memberikan kode akhir:
1. Periksa seluruh pemanggilan getDocs(), getDoc(), onSnapshot(), addDoc(), setDoc(), updateDoc(), dan deleteDoc().
2. Identifikasi kemungkinan pembacaan data berulang.
3. Periksa kemungkinan listener ganda.
4. Pastikan cache dan mekanisme pembaruan data berjalan benar.
5. Jelaskan bagian yang dioptimalkan dan alasannya.
6. Perkirakan potensi penghematan berdasarkan pola akses, bukan angka penghematan yang tidak terukur.

**TUJUAN UTAMA:** Membuat aplikasi tetap cepat, stabil, aman, dan berfungsi lengkap dengan penggunaan kuota Firebase Firestore seminimal mungkin, terutama READS, tanpa mengurangi kualitas layanan website.

---
## Cara aturan ini diterapkan di proyek ini (untuk pengembang berikutnya)
* Semua pembacaan koleksi lewat `DB.list()` (assets/js/firebase-config.js) yang memakai cache pusat `Memo` (assets/js/cache.js). Jangan menulis `fs.collection(x).get()` baru bila `DB.list(x)` cukup.
* Dokumen tunggal lewat `getDok(koleksi, id)`. Bacaan khusus yang tidak cocok dengan `DB.list` dibungkus `Memo.ambilTTL(kunci, ttl, pemuat, paksa, {deps})`.
* Penulisan: `DB.add/update/remove` (cache ikut ditambal, `update` dilewati bila tidak ada perubahan). Penulisan langsung (`fs.collection().doc().set`, `batch.commit`) otomatis menandai cache koleksinya kedaluwarsa lewat kait di firebase-config.js; bila halaman menambal cache sendiri, panggil `Memo.sahkan(nama)` / `Memo.ubah(nama, fn)`.
* Jangan membuat cache baru di berkas bagian. Jangan memakai `onSnapshot` tanpa menyimpan dan memanggil unsubscribe.

## Tahap 8 — Presensi Guru
Halaman Monitoring Guru menggunakan koleksi `sagu_presensiguru`. Aturan tahap 7 telah memuat izin admin-only untuk baca/tulis pada koleksi tersebut (`sadm()`). Pastikan blok ini tetap ada pada rules aktif:

```firestore
match /{c}/{id} {
  allow read: if c == 'sagu_presensiguru' && sadm();
  allow write: if c == 'sagu_presensiguru' && sadm();
}
```

Jangan menambahkan blok duplikat jika aturan tersebut sudah ada. Gabungkan dengan aturan wildcard yang ada dan deploy setelah pemeriksaan.

## Tahap 9 — cache query khusus dan dashboard
- Query khusus yang sering dibuka ulang (nilai/rapor siswa, daftar tugas/ujian, jurnal terbaru, analitik, monitoring) memakai `Memo.ambilTTL` dengan TTL singkat.
- Status pengumpulan/jawaban siswa memakai cache memori singkat dan dibuang setelah siswa berhasil mengirim.
- Cache subkoleksi jawaban tidak dipersistenkan ke `sessionStorage`.
- Tombol Muat Ulang tetap menjadi jalur untuk meminta data baru.
- Rincian file dan batasan uji: `LAPORAN_OPTIMASI_FIRESTORE_TAHAP_9.md`.
