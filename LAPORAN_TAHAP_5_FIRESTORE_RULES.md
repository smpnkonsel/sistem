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
