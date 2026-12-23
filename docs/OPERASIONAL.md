# Panduan Operasional SAKTI

Perintah di bawah belum dijalankan di akun Anda (penyusun tidak punya akses). Jalankan satu per satu dan periksa hasilnya di Console.
Proyek Firebase `apk-pembelajaran-f71cb` dipakai **bersama aplikasi lain**: backup dan anggaran berlaku untuk seluruh proyek, bukan hanya SAKTI.

## 1. Backup Firestore terjadwal
Butuh paket Blaze dan `gcloud` (login ke akun pemilik proyek).
```
gcloud config set project apk-pembelajaran-f71cb
# harian, disimpan 7 hari
gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d
# mingguan, disimpan 14 minggu (112d)
gcloud firestore backups schedules create --database='(default)' --recurrence=weekly --day-of-week=SUNDAY --retention=14w
gcloud firestore backups schedules list --database='(default)'
```
Uji pemulihan sekali ke database baru (jangan menimpa produksi):
`gcloud firestore databases restore --source-backup=<NAMA_BACKUP> --destination-database=uji-pulih`

## 2. Anggaran dan peringatan kuota
- **Anggaran biaya** (peringatan email di 50/90/100%):
  `gcloud billing budgets create --billing-account=<ID_BILLING> --display-name="SAKTI" --budget-amount=20USD --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0`
- **Peringatan lonjakan read** (lebih dini daripada tagihan): Console > Monitoring > Alerting > Create policy > metrik
  `firestore.googleapis.com/document/read_count`, agregasi *rate* 1 jam, ambang sesuai pola normal Anda (lihat grafik Usage 2 minggu lalu dulu), kirim ke email.
- Pantau mingguan: Firebase Console > Firestore > Usage. Lonjakan mendadak biasanya berarti ada halaman yang kehilangan cache.

## 3. Penghematan terbesar yang tinggal diaktifkan (tindakan admin, bukan kode)
Admin > Pengaturan > Pemeliharaan > **"Tandai periode pada data lama"**, lalu aktifkan *periodeTerTag*.
Setelah itu koleksi akademik (presensi, nilai, pelanggaran, catatan, remedial, pengayaan, pesan, materi, tp, evaluasi) hanya dibaca untuk tahun ajaran + semester terpilih, bukan semua tahun (lihat `PERIODE_SERVER` di `assets/js/firebase-config.js`).
Karena itu penomoran halaman (pagination) tidak ditambahkan: daftar yang dibaca selalu dibatasi per pengguna (guru/siswa/anak) dan per periode, jadi ukurannya tetap kecil; pagination hanya menambah kompleksitas.

## 4. Publikasi dan lingkungan
- **Produksi**: push ke `main` -> `.github/workflows/deploy.yml` menjalankan `npm run cek`, uji UI, lalu `npm run bangun` dan menerbitkan **hanya isi `dist/`**. `docs/`, `tests/`, `tools/`, `firestore.rules`, `*.md` tidak ikut terbit. Prasyarat: Settings > Pages > Source = *GitHub Actions*.
- **Staging**: buat proyek Firebase terpisah, daftarkan Web App, simpan JSON konfigurasinya di secret repo `FIREBASE_CONFIG_STAGING`, jalankan workflow *Bangun Staging*. Hasilnya artefak `sakti-staging` (konfigurasi diganti hanya di salinan build) yang bisa Anda unggah ke repo/hosting staging.
  Deploy rules ke staging: isi `.firebaserc` (alias `staging`), lalu `firebase deploy --only firestore:rules -P staging`. Di staging, buat dulu akun admin lewat alur setup awal.
- **Cap versi**: `bangun` menambah `?v=<hash isi>` pada tiap skrip/CSS; berkas yang berubah otomatis dimuat ulang browser, yang tidak berubah tetap di-cache. Tidak perlu lagi mengubah `?v=` manual.

## 5. Alur kerja harian
```
npm install          # sekali
npm run cek          # sebelum commit
npm run test:ui
npm run test:rules   # butuh Java; setelah mengubah firestore.rules
npm run bangun       # lihat hasil publikasi di dist/
```
