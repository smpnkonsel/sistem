/* Halaman masuk KHUSUS ADMIN & GURU: masuk dan pengaturan awal (admin pertama + profil sekolah).
   Pendaftaran & masuk orang tua ada di login-ortu.js (halaman login-ortu.html).
   Sesi login disimpan PER TAB (Persistence.SESSION), jadi tiap tab bisa memakai akun berbeda.
   Akun admin pertama dibuat lewat Pengaturan Awal; akun guru dibuat oleh admin di dalam aplikasi.
   Bergantung pada: auth, fs, masuk, muatSekolah, getDok, muatProfil, rumah, ROOT, periodeDefault (opsional). */
(() => {
 const $ = id => document.getElementById(id);
 const rapikan = s => String(s ?? '').replace(/\s+/g, ' ').trim();
 const DOM_GURU = (window.GuruUmum && GuruUmum.DOMAIN) || '@smp.belajar.id';
 // Guru masuk memakai NIP (atau username lama); admin memakai email lengkap.
 const keEmail = v => { v = String(v || '').trim(); return v.includes('@') ? v : v + DOM_GURU; };
 let sibuk = false;      // true selama proses pengaturan awal / saat menunggu hasil masuk, agar pengalihan otomatis tidak ikut jalan
 let siapMasuk = false;  // auto-masuk menunggu pengecekan awal selesai
 let cekJalan = false;   // mencegah muatProfil + pengalihan berjalan dobel

 const PERAN_BOLEH = ['admin_sekolah', 'guru']; // halaman ini hanya untuk admin & guru

 const SESI = firebase.auth.Auth.Persistence.SESSION;
 const siapSesi = auth.setPersistence(SESI).catch(e => console.warn('Persistence sesi gagal:', e));

 const pesan = e => {
  const c = e && e.code || '';
  return ({
   'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
   'auth/invalid-email': 'Format email tidak valid.',
   'auth/weak-password': 'Kata sandi terlalu lemah (minimal 6 karakter).',
   'auth/wrong-password': 'Email atau kata sandi salah.',
   'auth/invalid-credential': 'Email atau kata sandi salah.',
   'auth/user-not-found': 'Email atau kata sandi salah.',
   'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.',
   'auth/network-request-failed': 'Tidak ada koneksi internet.',
   'auth/operation-not-allowed': 'Login Email/Password belum diaktifkan di Firebase Authentication.'
  })[c] || (e && e.message) || 'Terjadi kesalahan.';
 };

 const periode = () => {
  if (typeof periodeDefault === 'function') return periodeDefault();
  const d = new Date(), y = d.getFullYear(), ganjil = d.getMonth() >= 6;
  return { ta: ganjil ? `${y}/${y + 1}` : `${y - 1}/${y}`, sem: ganjil ? 'Ganjil' : 'Genap' };
 };

 /* ---------- Tampilan: formulir Masuk, atau Pengaturan Awal bila belum ada admin ---------- */
 const JUDUL = {
  masuk: ['Masuk Admin & Guru', 'Kelola data dan pembelajaran sekolah'],
  admin: ['Pengaturan Awal', 'Buat admin pertama dan profil sekolah']
 };
 const FORM = { masuk: 'f', admin: 'fa' };
 function tampil(t) {
  Object.entries(FORM).forEach(([k, id]) => { $(id).hidden = k !== t; });
  const j = JUDUL[t], h = document.querySelector('.lg-title'), s = document.querySelector('.lg-sub');
  if (h) h.textContent = j[0];
  if (s) s.textContent = j[1];
 }

 /* ---------- Awal: nama sekolah + cek apakah admin pertama sudah ada (paralel) ---------- */
 (async () => {
  try { const d = JSON.parse(localStorage.getItem('sekolah') || 'null'); if (d && d.nama) $('nm').textContent = d.nama; } catch (_) {}
  const [s, ada] = await Promise.all([
   muatSekolah().catch(() => null),
   // bila gagal dibaca, anggap admin sudah ada (aman: formulir admin tetap tertutup)
   getDok('setup', 'done').then(d => !!d).catch(() => true) // dokumen yang tak pernah berubah: dibaca sekali per sesi
  ]);
  if (s && s.nama) $('nm').textContent = s.nama;
  $('muat').hidden = true;
  tampil(ada ? 'masuk' : 'admin');     // belum ada admin: hanya formulir Pengaturan Awal
  await siapSesi;                      // pastikan mode sesi-per-tab aktif sebelum membaca pengguna
  siapMasuk = ada;
  if (auth.currentUser) cekLogin(auth.currentUser);
 })();

 /* ---------- Sudah login (di tab ini)? langsung masuk ---------- */
 async function cekLogin(u) {
  if (!u || sibuk || !siapMasuk || cekJalan) return;
  cekJalan = true;
  try {
   const p = await muatProfil(u.uid);
   // Halaman ini khusus admin & guru: akun orang tua harus lewat login-ortu.html.
   if (!PERAN_BOLEH.includes(p.role)) {
    throw Error(p.role === 'siswa' ? 'Akun ini adalah akun siswa. Silakan masuk melalui menu Login Siswa.' : 'Akun ini adalah akun orang tua/wali. Silakan masuk lewat halaman Login Orang Tua.');
   }
   location.href = rumah(p.role);
  } catch (e) {
   await auth.signOut().catch(() => {});
   $('er').textContent = e.message;
   $('bt').disabled = false; $('bt').textContent = 'Masuk';
   cekJalan = false;
  }
 }
 auth.onAuthStateChanged(cekLogin);

 /* ---------- Masuk ---------- */
 $('f').onsubmit = async e => {
  e.preventDefault(); $('er').textContent = ''; $('bt').disabled = true; $('bt').textContent = 'Memproses…'; sibuk = true;
  try {
   await siapSesi;
   await masuk(keEmail($('em').value), $('pw').value, false);   // false = sesi per tab
   sibuk = false;                       // masuk berhasil: izinkan pengalihan
   await cekLogin(auth.currentUser);    // muat profil, cek peran, lalu pindah ke dashboard
  } catch (x) {
   sibuk = false; $('er').textContent = pesan(x);
   $('bt').disabled = false; $('bt').textContent = 'Masuk';
  }
 };

 /* ---------- Pengaturan awal: admin pertama + profil sekolah (berurutan) ---------- */
 $('fa').onsubmit = async e => {
  e.preventDefault(); const er = $('er3'); er.textContent = '';
  const v = Object.fromEntries(new FormData(e.target));
  const nama = rapikan(v.nama), email = v.email.trim(), sekolah = rapikan(v.sekolah), npsn = rapikan(v.npsn);
  if (v.pw !== v.pw2) return er.textContent = 'Kata sandi dan ulangannya tidak sama.';
  if (nama.length < 2) return er.textContent = 'Nama admin wajib diisi.';
  if (sekolah.length < 3) return er.textContent = 'Nama sekolah wajib diisi.';
  $('ba').disabled = true; sibuk = true;
  let cred = null, profilAda = false;
  try {
   await auth.setPersistence(SESI);
   cred = await auth.createUserWithEmailAndPassword(email, v.pw);
   const id = cred.user.uid, p = periode(), t = Date.now();
   // Harus berurutan: aturan menilai "admin" dari dokumen users, jadi dokumen itu dibuat paling awal.
   await fs.collection('users').doc(id).set({ uid: id, nama, email, role: 'admin_sekolah', aktif: true, foto: '', dibuat: t });
   profilAda = true;
   await fs.collection('sekolah').doc('profil').set({ nama: sekolah, npsn, dibuat: t });
   await fs.collection('sekolah').doc('publik').set({ daftarOrtu: true, dibuat: t }); // membuka pendaftaran orang tua
   await fs.collection('pengaturan').doc('utama').set({ ta: p.ta, sem: p.sem, batasHadir: 75, batasPoin: 50, dibuat: t });
   await fs.collection('setup').doc('done').set({ dibuat: t, oleh: id }); // terakhir: baru sekarang setup dianggap selesai
   location.href = ROOT + rumah('admin_sekolah');
  } catch (x) {
   console.error('Pengaturan awal:', x);
   if (profilAda) await fs.collection('users').doc(cred.user.uid).delete().catch(() => {});
   if (cred) await cred.user.delete().catch(() => {});
   sibuk = false; $('ba').disabled = false;
   er.textContent = x.code === 'permission-denied'
    ? 'Ditolak oleh aturan Firestore. Pastikan firestore.rules sudah dipublikasikan, atau pengaturan awal memang sudah selesai (muat ulang halaman).'
    : pesan(x);
  }
 };
})();