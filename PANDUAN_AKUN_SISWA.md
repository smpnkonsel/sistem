# Fondasi Akun Siswa SAGU

## Alur
1. Admin mengisi Data Master > Data Siswa seperti biasa.
2. Admin membuka Data Master > Akun Siswa (NIS).
3. Klik Buat akun pada siswa yang dipilih.
4. Sistem membuat akun Firebase Authentication dengan email teknis `<NIS>@siswa.sagu.id`, serta dokumen profil `sagu_users/{uid}` dengan role `siswa`.
5. Kata sandi awal acak ditampilkan satu kali. Admin menyampaikannya langsung kepada siswa.
6. Siswa masuk melalui `login-siswa.html` menggunakan NIS dan kata sandi awal.

## Catatan wajib
- Setelah perubahan `firestore.rules`, publikasikan rules ke Firebase Console sebelum menguji.
- Firebase Authentication harus mengaktifkan Email/Password.
- Domain `siswa.sagu.id` hanya dipakai sebagai email teknis autentikasi; siswa tidak perlu memiliki email tersebut.
- Kata sandi awal tidak disimpan di Firestore. Jika hilang, fitur reset akun perlu dibuat oleh admin.
- Tahap ini baru fondasi login dan dashboard. Akses materi, tugas, ujian, nilai, dan perkembangan belum diimplementasikan.
