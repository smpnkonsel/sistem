# Uji otomatis

Menjalankan aplikasi di jsdom dengan Firestore & Auth TIRUAN (tanpa jaringan, tanpa menyentuh data asli).

    cd uji && npm install && npm test

| Mode | Yang diperiksa |
|---|---|
| `pages` | Semua halaman dimuat penuh untuk Admin/Guru/Orang Tua: tidak boleh ada galat JavaScript |
| `spa`   | Menelusuri seluruh menu dalam satu sesi (tanpa muat ulang) + hitungan reads |
| `unit`  | Cache pusat: hit/miss, invalidasi saat menulis, TTL, sessionStorage, izin, SCOPE |
| `ui`    | Tombol Tambah/Ubah/Hapus Data Siswa (dan reads yang dipakai) |
| `cap`   | Tabel besar: batas baris, "Tampilkan lebih banyak", pencarian, cetak |
| `sinkron` | Skenario 1-5 sinkronisasi master (mapel, guru, siswa, pindah kelas, cache), pencegah hapus/nama kembar, kegagalan sebagian, migrasi relasi |
| `depan` | Halaman depan (index, login, login orang tua) tanpa galat |
| `jurnal` | Jurnal Kelas dari Jadwal: Monitoring admin = panel guru (satu sumber), tombol Isi mengisi formulir, pengingat dashboard guru |
| `hemat` | Dasbor dua tahap, peratakan presensi model baru, pembacaan per kelas |
| `periode` | Penandaan periode data lama + filter server: kesetaraan hasil, penolakan tanpa cadangan, dokumen yang ditolak Rules, jalan mundur |

Catatan jujur: tiruan ini hanya mencerminkan dua aturan (nilai 0-100, status presensi) dan TIDAK menegakkan Security Rules lainnya dan tidak memeriksa indeks komposit.
Untuk itu uji `firestore.rules` dengan Firebase Emulator (butuh Java) sebelum dipakai di produksi.
Tambahkan data contoh di `seed.js` bila membuat halaman/koleksi baru.
