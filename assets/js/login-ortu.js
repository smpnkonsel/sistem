/* Halaman masuk & daftar KHUSUS ORANG TUA/WALI.
   Terpisah dari login.js (admin/guru + pengaturan awal). Tidak ada formulir admin di sini.
   Alur daftar: orang tua mengisi identitas + No. KK. Aplikasi membaca indeks kk/{nokk} (1 read);
   bila ada, profil dibuat dan Firestore Rules mencocokkan anakNis dengan indeks tersebut.
   Sesi login disimpan PER TAB (Persistence.SESSION), jadi tiap tab bisa memakai akun berbeda.
   Bergantung pada: auth, fs, masuk, muatSekolah, muatProfil, rumah, ROOT (dari firebase-config.js / auth.js). */
(() => {
 const $ = id => document.getElementById(id);
 const rapikan = s => String(s ?? '').replace(/\s+/g, ' ').trim();
 const TOLAK = 'No. KK tidak ditemukan di Data Siswa. Periksa kembali nomornya, atau hubungi admin sekolah (pendaftaran orang tua juga harus sudah dibuka sekolah).';
 let sibuk = false;      // true selama proses daftar / saat menunggu hasil masuk, agar pengalihan otomatis tidak ikut jalan
 let siapMasuk = false;  // auto-masuk menunggu pengaturan sesi selesai
 let cekJalan = false;   // mencegah muatProfil + pengalihan berjalan dobel

 const SESI = firebase.auth.Auth.Persistence.SESSION;
 const siapSesi = auth.setPersistence(SESI).catch(e => console.warn('Persistence sesi gagal:', e));

 const pesan = e => {
  const c = e && e.code || '';
  return ({
   'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
   'auth/invalid-email': 'Format email tidak valid.',
   'auth/missing-email': 'Isi email lebih dulu.',
   'auth/weak-password': 'Kata sandi terlalu lemah (minimal 6 karakter).',
   'auth/wrong-password': 'Email atau kata sandi salah.',
   'auth/invalid-credential': 'Email atau kata sandi salah.',
   'auth/user-not-found': 'Email atau kata sandi salah.',
   'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.',
   'auth/network-request-failed': 'Tidak ada koneksi internet.',
   'auth/operation-not-allowed': 'Metode login ini (Email/Password atau Google) belum diaktifkan di Firebase Authentication.',
   'auth/popup-closed-by-user': 'Jendela Google ditutup sebelum selesai. Coba lagi.',
   'auth/cancelled-popup-request': 'Jendela Google ditutup sebelum selesai. Coba lagi.',
   'auth/popup-blocked': 'Pop-up diblokir browser. Izinkan pop-up untuk situs ini, lalu coba lagi.',
   'auth/unauthorized-domain': 'Domain situs ini belum diizinkan di Firebase Authentication (Authorized domains).',
   'auth/account-exists-with-different-credential': 'Email ini sudah terdaftar dengan kata sandi. Masuk memakai email dan kata sandi.'
  })[c] || (e && e.message) || 'Terjadi kesalahan.';
 };

 /* ---------- Profil wali dari No. KK: 1 read ke indeks kk/{nokk}, lalu 1 write ke users/{uid} ---------- */
 async function buatProfil(u, nama, kk) {
  const idx = await fs.collection('kk').doc(kk).get();                 // 1 read
  const peta = idx.exists ? (idx.data().anak || {}) : {};
  const nisList = Object.keys(peta);
  if (!nisList.length) throw { code: 'permission-denied' };            // KK tidak ada / kosong
  await fs.collection('users').doc(u.uid).set({                        // 1 write (Rules mencocokkan anakNis dengan indeks)
   uid: u.uid, email: u.email || '', nama, role: 'wali_murid', aktif: true,
   nokk: kk,
   anak: nisList.map(nis => ({ nis, nama: peta[nis] || '', kelas: '', jk: '' })),
   anakNis: nisList, dibuat: Date.now()
  });
 }

 /* ---------- Tampilan: pindah Masuk <-> Daftar lewat tautan di bawah form ---------- */
 const JUDUL = {
  masuk: ['Selamat Datang', 'Pantau perkembangan anak Anda'],
  daftar: ['Daftar Orang Tua', 'Isi No. KK sesuai data sekolah'],
  lengkap: ['Lengkapi Data', 'Isi No. KK untuk menyelesaikan pendaftaran']
 };
 const FORM = { masuk: 'f', daftar: 'fd', lengkap: 'fl' };
 function tampil(t) {
  Object.entries(FORM).forEach(([k, id]) => { const el = $(id); if (el) el.hidden = k !== t; });
  const j = JUDUL[t], h = document.querySelector('.lg-title'), s = document.querySelector('.lg-sub');
  if (h) h.textContent = j[0];
  if (s) s.textContent = j[1];
  $('er').textContent = ''; if ($('ok')) $('ok').textContent = ''; $('er2').textContent = ''; if ($('er4')) $('er4').textContent = ''; if ($('erg')) $('erg').textContent = '';
 }
 document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault(); tampil(a.dataset.go); window.scrollTo(0, 0);
 }));

 /* ---------- Awal: formulir langsung tampil; nama sekolah menyusul di latar belakang ---------- */
 (async () => {
  try { const d = JSON.parse(localStorage.getItem('sekolah') || 'null'); if (d && d.nama) $('nm').textContent = d.nama; } catch (_) {}
  $('muat').hidden = true;
  tampil('masuk');
  muatSekolah().then(s => { if (s && s.nama) $('nm').textContent = s.nama; }).catch(() => {});
  await siapSesi;       // pastikan mode sesi-per-tab aktif sebelum membaca pengguna
  siapMasuk = true;
  if (auth.currentUser) cekLogin(auth.currentUser);
 })();

 /* ---------- Sudah login (di tab ini)? langsung masuk ---------- */
 async function cekLogin(u) {
  if (!u || sibuk || !siapMasuk || cekJalan) return;
  cekJalan = true;
  try {
   const p = await muatProfil(u.uid);
   // Halaman ini khusus orang tua/wali: admin & guru harus lewat login.html.
   if (p.role !== 'wali_murid') {
    throw Error('Akun ini adalah akun admin/guru. Silakan masuk lewat halaman Login Admin & Guru.');
   }
   location.href = rumah(p.role);
  } catch (e) {
   await auth.signOut().catch(() => {});
   $('er').textContent = e.message;
   if ($('erg')) $('erg').textContent = e.message;   // terlihat bila masuk lewat tombol Google di form Daftar
   $('bt').disabled = false; $('bt').textContent = 'Masuk';
   cekJalan = false;
  }
 }
 auth.onAuthStateChanged(cekLogin);

 /* ---------- Masuk ---------- */
 $('f').onsubmit = async e => {
  e.preventDefault(); $('er').textContent = ''; if ($('ok')) $('ok').textContent = '';
  $('bt').disabled = true; $('bt').textContent = 'Memproses…'; sibuk = true;
  try {
   await siapSesi;
   await masuk($('em').value.trim(), $('pw').value, false);   // false = sesi per tab
   sibuk = false;                       // masuk berhasil: izinkan pengalihan
   siapMasuk = true;
   await cekLogin(auth.currentUser);    // muat profil, cek peran, lalu pindah ke dashboard
  } catch (x) {
   sibuk = false; $('er').textContent = pesan(x);
   $('bt').disabled = false; $('bt').textContent = 'Masuk';
  }
 };

 /* ---------- Lupa kata sandi: kirim tautan atur ulang ke email orang tua ----------
    Pesan sengaja sama baik email terdaftar maupun tidak (agar daftar email tidak bisa ditebak). */
 let tunggu = 0;
 if ($('lupa')) $('lupa').onclick = async e => {
  e.preventDefault();
  const er = $('er'), ok = $('ok') || {}, em = $('em').value.trim(); er.textContent = ''; ok.textContent = '';
  if (!em) { er.textContent = 'Isi email Anda di kolom Email, lalu klik "Lupa kata sandi?".'; $('em').focus(); return; }
  if (Date.now() < tunggu) { er.textContent = 'Tunggu sebentar sebelum meminta tautan lagi.'; return; }
  try {
   auth.languageCode = 'id';
   await auth.sendPasswordResetEmail(em);
  } catch (x) {
   if (x.code !== 'auth/user-not-found') { er.textContent = pesan(x); return; }
  }
  tunggu = Date.now() + 30000;
  ok.textContent = 'Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Cek kotak masuk dan folder spam. Mendaftar dengan Google? Pilih Daftar, lalu gunakan tombol Google di bagian atas.';
 };

 /* ---------- Daftar orang tua: cocokkan No. KK; bila ditemukan langsung masuk ---------- */
 $('fd').onsubmit = async e => {
  e.preventDefault(); const er = $('er2'); er.textContent = '';
  const v = Object.fromEntries(new FormData(e.target));
  const nama = rapikan(v.nama), email = v.email.trim(), kk = String(v.kk).replace(/\s/g, '');
  if (v.pw !== v.pw2) return er.textContent = 'Kata sandi dan ulangannya tidak sama.';
  if (!/^\d{16}$/.test(kk)) return er.textContent = 'No. KK harus 16 digit angka.';
  if (nama.length < 2) return er.textContent = 'Nama orang tua wajib diisi.';
  const bd = $('bd'), teks = bd.textContent;
  bd.disabled = true; bd.textContent = 'Memeriksa data…'; sibuk = true;
  let cred = null;
  try {
   await auth.setPersistence(SESI);
   cred = await auth.createUserWithEmailAndPassword(email, v.pw);
   await buatProfil(cred.user, nama, kk);
   location.href = ROOT + rumah('wali_murid');   // No. KK ditemukan: langsung masuk
  } catch (x) {
   if (cred) await cred.user.delete().catch(() => {}); // jangan tinggalkan akun tanpa profil
   sibuk = false; bd.disabled = false; bd.textContent = teks;
   er.textContent = x.code === 'permission-denied' ? TOLAK : pesan(x);
  }
 };

 /* ---------- Google (masuk & daftar) ---------- */
 const gprov = () => { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
 // Akun baru tanpa profil dihapus; akun lama hanya dikeluarkan dari sesi ini
 async function bersihkan(r) {
  if (r.additionalUserInfo && r.additionalUserInfo.isNewUser) await r.user.delete().catch(() => auth.signOut().catch(() => {}));
  else await auth.signOut().catch(() => {});
 }

 /* Google (hanya ada di form Daftar, paling atas): pilih akun dulu.
    - Akun sudah punya profil  -> langsung masuk ke dasbor (hanya bila peran wali_murid).
    - Akun belum punya profil  -> tampil langkah "Lengkapi Data" (nama, No. KK). */
 let gBaru = null;   // hasil login Google yang menunggu No. KK
 async function lewatGoogle(erId, b) {
  const er = $(erId); er.textContent = ''; b.disabled = true; sibuk = true;
  let r = null, lanjut = false;
  try {
   await siapSesi; await auth.setPersistence(SESI);
   r = await auth.signInWithPopup(gprov());
   let ada = false;
   if (!(r.additionalUserInfo && r.additionalUserInfo.isNewUser)) {   // akun baru pasti belum punya profil
    try { ada = (await fs.collection('users').doc(r.user.uid).get()).exists; }
    catch (_) { ada = false; }   // rules menolak membaca dokumen yang belum ada: anggap belum terdaftar
   }
   lanjut = true;
   if (ada) { sibuk = false; siapMasuk = true; await cekLogin(r.user); }      // sudah terdaftar: cek peran lalu masuk
   else {                                                    // belum: lengkapi data dulu (sibuk tetap true)
    gBaru = r;
    $('gemail').textContent = r.user.email || '';
    const fl = $('fl'); fl.reset(); fl.elements.nama.value = rapikan(r.user.displayName);
    tampil('lengkap'); fl.elements.kk.focus();
   }
  } catch (x) {
   if (r && !lanjut) await bersihkan(r);
   sibuk = false; er.textContent = pesan(x);
  }
  b.disabled = false;
 }
 if ($('gd')) $('gd').onclick = () => lewatGoogle('erg', $('gd'));   // Google hanya ada di form Daftar

 if ($('fl')) $('fl').onsubmit = async e => {
  e.preventDefault(); const er = $('er4'); er.textContent = '';
  if (!gBaru) { tampil('daftar'); $('er2').textContent = 'Sesi Google berakhir. Silakan pilih Google lagi.'; return; }
  const v = Object.fromEntries(new FormData(e.target));
  const nama = rapikan(v.nama), kk = String(v.kk).replace(/\s/g, '');
  if (nama.length < 2) return er.textContent = 'Nama orang tua wajib diisi.';
  if (!/^\d{16}$/.test(kk)) return er.textContent = 'No. KK harus 16 digit angka.';
  const bl = $('bl'), teks = bl.textContent;
  bl.disabled = true; bl.textContent = 'Memeriksa data…';
  try {
   await buatProfil(gBaru.user, nama, kk);
   location.href = ROOT + rumah('wali_murid');   // No. KK cocok: baru masuk dasbor
  } catch (x) {
   bl.disabled = false; bl.textContent = teks;     // tetap di langkah ini agar data bisa dikoreksi
   er.textContent = x.code === 'permission-denied' ? TOLAK : pesan(x);
  }
 };

 // Batal: akun Google baru tanpa profil dihapus; akun lama hanya dikeluarkan dari sesi ini
 if ($('batal')) $('batal').onclick = async e => {
  e.preventDefault(); const r = gBaru; gBaru = null;
  if (r) await bersihkan(r);
  sibuk = false; tampil('daftar');
 };
})();