# Laporan Audit & Revisi SAKTI (20 Des 2026)

## A. Kesalahan yang ditemukan dan perbaikannya
| # | Temuan | Dampak | Perbaikan |
|---|--------|--------|-----------|
| 1 | Rules tidak punya aturan untuk `sagu_kredensial` dan `sagu_kartu_publik` | Halaman Akun Siswa gagal dimuat (permission-denied); verifikasi kartu QR tanpa login gagal | Ditambahkan: kredensial = admin saja; kartu publik = `get` publik, `list` ditolak, tulis admin |
| 2 | File rules bernama `firestore (1).rules` (riwayat mencatat sudah dikonsolidasi ke `firestore.rules`); alias koleksi `bank_soal_paket` tanpa awalan tidak pernah cocok; `sagu_aktivitas` masih boleh ditulis semua pengguna padahal pencatatan dimatikan | Salah nama, aturan mati, jalur tulis terbuka | Diganti nama; alias dibuang; tulis `sagu_aktivitas` ditutup (admin tetap bisa baca/hapus sisa) |
| 3 | 104 dari 113 halaman tidak memuat `ui-global.css`; CSS modal ditulis dua kali (di CSS dan dalam `ui-global.js`) dan sudah tidak sinkron (versi JS tanpa saklar, loading, dan normalisasi modal lama) | Muat ulang (F5) di sub-halaman = modal/saklar tampil lain | Tautan dipasang di 95 halaman; salinan CSS dalam JS dihapus, diganti pemuat otomatis dari lokasi berkas (diuji) |
| 4 | z-index modal 50…99999 saling menimpa; modal 99999 menutupi toast global 20002 | Toast/konfirmasi tertutup | Tangga lapisan tunggal: modal lama 19000 < modal global 20001 < toast 20002 |
| 5 | `pratinjau.js` mengimpor `parser.js?v=6` sedangkan modul lain `parser.js` | Dua instance modul termuat | Satu URL |
| 6 | `ui-global.js?v=1` vs tanpa `?v` | Router SPA memuat dua kali (kunci URL berbeda) | URL seragam |
| 7 | Bentrok CSS: `input.nl` RCHK (78px) menimpa Penilaian (90px) setelah berpindah halaman | Lebar input berubah | Kelas khusus `nl-rchk` |
| 8 | Kode mati/duplikat: 7 pasang berkas identik GURU↔SISWA, `GURU/js/{paket,kerjakan,target,util,pratinjau-paket,nilai-online}.js` (mengimpor `firebase.js` yang tidak ada), `SISWA/js/{inti,nilai,pembelajaran,pratinjau-paket}.js` (inti.js bentrok nama global dan memuat akun uji), `SISWA/css/siswa.css`, gambar ganda, `.vscode`, `favicon-48.png` | Beban dan risiko salah edit | Dihapus/disatukan (lihat C) |
| 9 | Modul Analisis guru (4 halaman) dan Penugasan lama: tidak ada di menu, membaca koleksi lama `tugas/kumpul/hasilujian` yang tidak punya aturan | Tidak terjangkau dan akan ditolak server | Dikeluarkan dan diarsipkan (`ARSIP-DIHAPUS.zip`) |
| 10 | Log debug di Akun Siswa (UID admin, project id) | Informasi bocor ke console | Dihapus |
| 11 | `dashboard-siswa.html`: `document.write('<base>')` tak berguna, Chart.js dari CDN/versi berbeda | Risiko tautan `#`, muat ganda | Dibuang; satu CDN & versi |
| 12 | Merek campur SAGU/SAKTI pada kelas CSS, API global, event, komentar | Tidak konsisten | `SAKTIUI`, `SAKTIRouter`, `.sakti-*`, `sakti:*`. **Tidak diubah**: awalan koleksi `sagu_`, domain `@siswa.sagu.id` |
| 13 | Domain akun siswa ditulis di dua berkas | Bisa tidak sinkron | `akun-siswa.js` memakai `emailLoginSiswa()` dari auth.js |

## B. Audit pemanggilan Firestore
- `onSnapshot`: **0** (tidak ada listener). Penulisan lewat hook di `firebase-config.js` (invalidasi cache otomatis); `DB.update` melewati penulisan bila tidak ada perubahan.
- Sebelum: Dasbor/Perkembangan/Nilai/Materi siswa dan 3 halaman admin membaca koleksi yang sama berulang tanpa cache bersama. Pembacaan langsung tersisa (impor Excel, cetak kartu, pemeliharaan, sinkron, login) bersifat sporadis dan sengaja membaca data segar.

| Bagian | Sebelum | Sesudah | Alasan |
|--------|---------|---------|--------|
| Dasbor siswa | 9 kueri tanpa cache tiap dibuka (nilai/presensi sampai 200 dok, +1 baca per tugas dan per ujian) | `SiswaData` + kunci cache yang sama dengan halaman Tugas/Ujian (60 dtk), data lain 3 mnt | Data sama dibaca dua kali oleh halaman berbeda |
| Perkembangan (4 halaman), Nilai Saya | Tiap halaman baca ulang nilai + remedial (sampai 300+300) | Satu kunci bersama dengan dasbor | Berpindah antar halaman tidak perlu baca ulang |
| Materi siswa | 2 kueri (sampai 400 dok) tiap dibuka | Cache 10 mnt | Materi jarang berubah |
| Monitoring Guru | Seluruh riwayat `presensiguru` semua tahun tiap 30 dtk | Hanya TA aktif (`ta ==`), cache 3 mnt, tombol Muat Ulang tetap memaksa | Koleksi tumbuh tiap hari |
| Analitik | Subkoleksi tiap tugas/ujian dibaca ulang setelah 20 dtk | 5 mnt; Muat ulang membuang cache | Pola N+1 |
| Permintaan Koreksi | Baca semua tiap dibuka dan tiap Muat | Cache 3 mnt; setujui/tolak otomatis membuatnya kedaluwarsa | Hook penulisan sudah ada |

**Estimasi (berdasarkan pola akses, bukan hasil ukur):** dalam sesi siswa yang membuka Beranda → Nilai → 4 halaman Perkembangan → Beranda dalam 3 menit, koleksi nilai dan remedial sebelumnya dibaca 7 kali, kini 1 kali (≈ −85% untuk dua koleksi itu). Pembukaan ulang Materi dalam 10 menit = 0 read. Untuk admin, pemakaian Monitoring/Analitik berulang kini paling banyak sekali per 3–5 menit (dulu tiap 20–30 dtk), dan `presensiguru` tidak lagi bertambah bebannya tiap tahun ajaran. Penghematan nyata bergantung jumlah siswa dan frekuensi buka; ukur lewat tab Usage di Firebase Console sebelum/sesudah.

## C. Berkas yang disatukan/dihapus
- Disatukan ke `assets/js/soal/`: storage, storageConfig, parser, parser-khusus (identik di GURU dan SISWA), pratinjau.
- Dipindah ke `assets/`: `rapor-digital.js` (siswa + orang tua), `ujian.css` (guru + siswa).
- 24 berkas `.md/.txt` di root → `docs/` (`PANDUAN.md`, `RIWAYAT-PERUBAHAN.md`, `INSTRUKSI_FIRESTORE.md`).
- Berkas 239 → 218 (+ README dan docs terpadu).

## D. Pengujian yang dijalankan
Sintaks seluruh JS; integritas referensi HTML/CSS/JS; bentrok nama global antar skrip (0); bentrok selector CSS; impor 4 modul soal dari GURU dan SISWA; UI global di DOM (11 skenario: konfirmasi, prompt, toast, tombol sibuk, panel lebar, tutup saat pindah halaman, pemuat CSS otomatis). **Belum diuji:** koneksi ke Firebase sungguhan dan uji rules di Emulator — lakukan sebelum dipublikasikan.

## E. Catatan yang perlu keputusan Anda
1. `sagu_kredensial` menyimpan sandi awal siswa sebagai teks biasa (hanya admin yang bisa baca). Pertimbangkan tidak menyimpannya setelah dicetak.
2. API key Drive (`storageConfig.js`) dan Firebase tertanam di klien: pastikan dibatasi HTTP referrer.
3. `docs/` dan `firestore.rules` ikut terpublikasi bila seluruh folder diunggah ke GitHub Pages; keluarkan bila tidak ingin publik.
4. `assets/template/TEMPLATE_DATA_SISWA.xlsm` tidak dirujuk kode (impor membuat templat sendiri); dibiarkan karena kemungkinan dipakai manual.
5. Rules ini hanya blok SAKTI; gabungkan dengan rules aplikasi lain pada proyek Firebase yang sama.

## F. Putaran 2 — kualitas, kuota, operasional
**Kode**
- `bank_soal` dan paket soal dibaca dengan `paksa:true` permanen di Bank Soal, Buat Tugas, dan Buat Ujian (cache dilewati tiap halaman dibuka/tiap ganti kelas, dan Bank Soal membaca ulang setelah setiap simpan). Kini memakai cache + pembaruan lokal dari `DB.add/update/remove`; hanya setelah simpan sebagian gagal dipaksa baca ulang.
- Modal pilih WhatsApp (`komunikasi.js`) dipindah ke `SAKTIUI.buka()` (Esc, klik latar, tutup saat pindah halaman, tema gelap). Tiga overlay lain ternyata pratinjau layar penuh (surat/cetak), bukan dialog, sehingga sengaja tidak diubah.
- Koreksi catatan sebelumnya: presensi siswa disimpan sebagai satu dokumen per siswa per bulan (`nis_YYYY-MM`), jadi `limit(200)` tidak berisiko memotong data. Itu bukan masalah.
- Paginasi tidak ditambahkan (alasan di OPERASIONAL.md §3); pengungkit terbesar adalah mengaktifkan *periodeTerTag* oleh admin.

**Alat**
- `npm run cek`: sintaks, referensi, bentrok global, rules vs kode, merek lama, z-index liar, ui-global.css terpasang. Diuji dengan menyisipkan 6 kerusakan sengaja: semuanya terdeteksi.
- `tests/ui-global.test.js`: 6 skenario, lulus. `tests/rules.test.js`: 7 skenario, **belum pernah dijalankan** (emulator tidak dapat diunduh di lingkungan penyusun).
- `npm run bangun`: dist/ hanya berkas runtime, cap versi otomatis (1751 rujukan), mode staging menukar konfigurasi Firebase hanya di salinan build. Diuji: hasil build lolos pemeriksa; sumber tidak berubah.
- Workflow GitHub: cek, deploy (Pages), staging. YAML valid dan `npm ci` cocok dengan lockfile; **belum pernah berjalan di GitHub**.

**Belum dikerjakan (alasan)**
- Memecah `penilaian.js` (50 KB) dan `sidebar.js` (22 KB): tanpa tes browser nyata, risiko merusak lebih besar daripada manfaatnya. Disarankan setelah ada smoke test per peran.
- Backup, anggaran, peringatan kuota, dan proyek staging adalah pengaturan akun Google Cloud/Firebase Anda; perintahnya ada di `docs/OPERASIONAL.md` tetapi belum dijalankan.
