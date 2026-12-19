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
