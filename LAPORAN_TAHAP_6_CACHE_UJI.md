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
