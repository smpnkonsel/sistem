# Panduan Ujian Online SAGU — Tahap 3

## Alur guru
1. Pastikan soal sudah dibuat dan aktif pada menu Bank Soal.
2. Buka Ujian & Bank Soal → Buat Ujian.
3. Pilih kelas/mapel, jadwal mulai-selesai, durasi, lalu centang soal yang akan dipakai.
4. Simpan sebagai draf. Buka Daftar Ujian lalu Terbitkan saat siap.
5. Buka Hasil Ujian untuk memeriksa jawaban siswa. Pilihan ganda dikoreksi pada halaman guru menggunakan kunci privat; uraian dinilai manual.

## Alur siswa
1. Masuk dengan akun NIS.
2. Buka menu Ujian. Ujian tampil jika sudah diterbitkan dan kelasnya cocok.
3. Kerjakan saat rentang jadwal aktif. Jawaban disimpan otomatis setiap 20 detik.
4. Klik Kumpulkan Jawaban. Setelah terkumpul, siswa tidak dapat mengubah jawaban.
5. Nilai tampil setelah guru menyimpan penilaian.

## Struktur data
- `sagu_ujian`: metadata ujian dan jadwal.
- `sagu_ujian/{id}/soal`: snapshot pertanyaan dan opsi tanpa kunci.
- `sagu_ujian/{id}/kunci/privat`: kunci jawaban yang hanya dapat dibaca guru pemilik/admin.
- `sagu_ujian/{id}/jawaban/{nis}`: jawaban siswa dan hasil penilaian.

## Keamanan dan batasan tahap ini
- Kunci jawaban dipisahkan dari pertanyaan publik; rules membatasi baca kunci kepada guru pemilik/admin.
- Rules membatasi siswa ke ujian terbit untuk kelasnya sendiri dan dokumen jawaban dengan ID NIS miliknya.
- Jadwal dan batas akhir diperiksa di aplikasi serta rules. Durasi ujian diperiksa pada browser; untuk penegakan durasi yang benar-benar anti-manipulasi perlu Cloud Functions/server timestamp dan backend tepercaya.
- Koreksi pilihan ganda dilakukan di halaman guru (bukan browser siswa). Hasil belum otomatis ditulis ke `sagu_nilai`, karena kebijakan pembobotan nilai ujian perlu ditetapkan terlebih dahulu.
- Uji rules di Firebase Emulator dan lakukan akun uji guru/siswa sebelum dipakai pada ujian sungguhan.

## Penerapan
Cadangkan rules yang sedang aktif. Gabungkan aturan `firestore.rules` tahap ini ke rules proyek Firebase tanpa menghapus aturan aplikasi lain, lalu deploy dan uji. Jangan menimpa rules produksi tanpa pemeriksaan.
