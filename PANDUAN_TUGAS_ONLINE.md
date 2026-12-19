# Panduan Penugasan Online SAGU — Tahap 4

## Alur guru
1. Masuk menggunakan akun guru.
2. Buka menu **Penugasan Online → Buat Tugas**.
3. Isi judul, kelas/mapel yang memang ditugaskan kepada akun, petunjuk, batas pengumpulan, nilai maksimal, dan tautan bahan bila ada.
4. Simpan sebagai draf. Periksa pada **Daftar Tugas**, lalu pilih **Terbitkan** agar siswa di kelas tersebut dapat melihatnya.
5. Buka **Pengumpulan & Nilai** untuk memeriksa jawaban, membuka tautan berkas siswa, memberi nilai, dan menulis umpan balik.

## Alur siswa
1. Masuk memakai akun siswa yang dibuat admin berdasarkan NIS.
2. Buka menu **Aktivitas → Tugas**.
3. Pilih tugas, baca petunjuk dan batas waktu.
4. Isi jawaban teks dan/atau tautan berkas (misalnya tautan Google Drive yang dapat diakses guru), lalu kumpulkan.
5. Buka kembali tugas untuk melihat status, nilai, dan umpan balik guru.

## Batasan tahap ini
- Pengiriman jawaban mendukung teks dan tautan berkas. Upload file langsung belum dibuat; siswa dapat mengunggah ke penyimpanan sekolah yang disetujui dan menempel tautannya.
- Siswa hanya dapat mengumpulkan atau memperbarui jawaban sampai batas waktu. Jawaban yang sudah dinilai tidak dapat diubah siswa.
- Guru hanya dapat membuat tugas pada pasangan kelas dan mapel yang ditetapkan admin.
- Nilai tugas tersimpan pada dokumen pengumpulan tugas. Integrasi otomatis ke koleksi `sagu_nilai` belum dilakukan karena skema bobot/komponen nilai sekolah perlu ditetapkan terlebih dahulu.
- Aturan Firestore harus digabungkan dengan aturan proyek yang sudah ada, bukan mengganti aturan aplikasi lain. Simpan salinan aturan lama sebelum menerapkan perubahan.

## Firestore
Koleksi baru: `sagu_tugas_online/{tugasId}`.
Subkoleksi pengumpulan: `sagu_tugas_online/{tugasId}/pengumpulan/{nis}`.
Pertanyaan tugas disimpan pada dokumen tugas, sedangkan jawaban siswa dipisahkan per NIS. Rules membatasi daftar tugas siswa ke kelasnya dan dokumen pengumpulan siswa ke NIS miliknya.
