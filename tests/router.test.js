/* Pengujian logika sidebar + router Hybrid SPA (assets/js/sidebar.js) di jsdom.
   Yang diuji: menu per peran, identitas, navigasi sebagian, Back/Forward, siklus hidup halaman, CSS/JS, laci HP.
   Yang TIDAK diuji: Firebase, login nyata, peramban sungguhan (jsdom bukan peramban). Lihat docs/LAPORAN-PENGUJIAN.md. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const PROYEK = path.resolve(__dirname, '..'), BASE = 'http://localhost:8080/';
const SB = fs.readFileSync(process.env.SB_FILE || path.join(PROYEK, 'assets/js/sidebar.js'), 'utf8');   // SB_FILE: uji berkas lain (pembanding)
const tunggu = async (kond, ms = 2000) => { const t = Date.now(); while (!kond()) { if (Date.now() - t > ms) throw new Error('waktu habis menunggu kondisi: ' + kond); await new Promise(r => setTimeout(r, 5)); } };
const jeda = ms => new Promise(r => setTimeout(r, ms));
const terbuka = [];
test.afterEach(() => { while (terbuka.length) { try { terbuka.pop().window.close(); } catch (_) {} } });

/* Bangun satu "peramban": halaman awal = berkas asli proyek, semua global yang disediakan berkas lain di-stub. */
function buat(awal, ME, opsi = {}) {
  const vc = new VirtualConsole(); const galat = []; vc.on('jsdomError', e => galat.push(e.message)); vc.on('error', e => galat.push(String(e)));
  const html = fs.readFileSync(path.join(PROYEK, awal), 'utf8');
  const dom = new JSDOM(html, { url: BASE + awal, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(win) { win.Boot = () => {}; } });   // skrip inline asli halaman awal memanggil Boot saat parsing
  terbuka.push(dom);
  const w = dom.window, d = w.document, log = { boot: [], leave: [], fetch: [], dimuat: [], konfirm: [], toast: [] };
  // jsdom tidak memuat sub-sumber: anggap setiap <link>/<script src> yang ditambahkan router selesai dimuat.
  new w.MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if ((n.tagName === 'LINK' && n.rel === 'stylesheet') || (n.tagName === 'SCRIPT' && n.src)) { log.dimuat.push((n.href || n.src)); setTimeout(() => n.dispatchEvent(new w.Event('load')), 1); }
  }))).observe(d, { childList: true, subtree: true });
  w.scrollTo = () => {}; w.fetch = async (u) => {
    const p = new URL(u).pathname.replace(/^\//, ''); log.fetch.push(p);
    if (opsi.lambat && opsi.lambat[p]) await jeda(opsi.lambat[p]);
    if (p.includes('hilang') || !fs.existsSync(path.join(PROYEK, p))) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => fs.readFileSync(path.join(PROYEK, p), 'utf8') };
  };
  Object.assign(w, {
    ROOT: BASE, ME, SEKOLAH: { nama: 'SMP Negeri 20 Konawe Selatan', logo: '' }, AKTIF: { ta: '2026/2027', sem: 'ganjil' },
    ADM: () => ME.role === 'admin_sekolah', esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    avatar: (f, n) => `<span class="ava"><i>${String(n || '?')[0]}</i></span>`, fotoUrl: u => String(u || ''),
    Periode: { label: (a, b) => a + ' · ' + String(b).toUpperCase(), lihat: () => null, setLihat() {} }, idPeriode: (a, b) => a + '_' + b,
    DB: { list: async () => opsi.periode || [] }, balikMode() {}, bukaBantuan() {}, keluar() { log.keluar = true; }, rumah: () => 'dashboard-admin.html',
    toast: (m) => log.toast.push(m), SAKTIUI: { confirm: async (m) => { log.konfirm.push(m); return opsi.izin !== false; } },
  });
  w.Boot = fn => { log.boot.push(w.location.pathname); Promise.resolve().then(() => {
    const m = d.getElementById('main'); m.innerHTML = `<h1>${d.title.split(' — ')[0]}</h1>`;
    w.buildSidebar(); if (opsi.diBoot) opsi.diBoot(w, log);
    d.dispatchEvent(new w.CustomEvent('sakti:page-ready', { detail: {} })); }); };
  d.addEventListener('sakti:page-leave', e => log.leave.push(e.detail));
  w.eval(SB);
  w.buildSidebar(); d.dispatchEvent(new w.CustomEvent('sakti:page-ready', { detail: {} }));
  return { w, d, log, galat, dom };
}
const ADMIN = { role: 'admin_sekolah', nama: 'Admin Uji', foto: '', waliKelas: [], binaan: [] };
const GURU = (wk = [], bn = []) => ({ role: 'guru', nama: 'Guru Uji', foto: '', waliKelas: wk, binaan: bn });
const grup = d => [...d.querySelectorAll('#menuNav > *')].map(e => e.matches('details') ? e.querySelector('summary').textContent.trim() : e.textContent.trim());
const item = (d, g) => [...[...d.querySelectorAll('#menuNav details')].find(x => x.querySelector('summary').textContent.trim() === g).querySelectorAll('.grp-isi a')].map(a => a.textContent.trim());

test('menu admin: urutan kelompok dan isi sesuai penataan', () => {
  const { d } = buat('dashboard-admin.html', ADMIN);
  assert.deepEqual(grup(d), ['Dashboard Sekolah', 'Data Master', 'Akademik', 'Monitoring', 'Akun Pengguna', 'Laporan', 'Komunikasi', 'Arsip Akademik', 'Pengaturan']);
  assert.deepEqual(item(d, 'Data Master'), ['Data Siswa', 'Status dan Riwayat Siswa', 'Alumni', 'Data Guru', 'Status dan Riwayat Guru', 'Data Kelas dan Wali Kelas', 'Data Mata Pelajaran', 'ID Card Siswa', 'ID Card Guru']);
  assert.deepEqual(item(d, 'Akademik'), ['Periode Akademik', 'Persiapan Semester Baru', 'Penugasan Guru', 'Daftar Penugasan Mengajar', 'Guru Pengganti', 'Penyusunan Jadwal', 'Jadwal Pelajaran', 'Jadwal Piket', 'Kalender Akademik', 'Penerbitan Rapor', 'Tutup Semester']);
  assert.deepEqual(item(d, 'Akun Pengguna'), ['Akun Guru', 'Akun Siswa (NIS)', 'Akun Orang Tua']);
  assert.deepEqual(item(d, 'Monitoring'), ['Peringatan Dini', 'Monitoring Kelengkapan Data', 'Monitoring Guru', 'Monitoring Jurnal', 'Monitoring Nilai', 'Monitoring RCHK']);
  assert.deepEqual(item(d, 'Laporan'), ['Dashboard Analitik', 'Leger Nilai', 'Rekap Presensi', 'Laporan Siswa', 'Grafik Sekolah']);
  assert.deepEqual(item(d, 'Komunikasi'), ['Pengumuman Sekolah', 'Notifikasi', 'Surat Sekolah', 'Arsip Komunikasi']);
  assert.deepEqual(item(d, 'Arsip Akademik'), ['Arsip Periode']);
  assert.deepEqual(item(d, 'Pengaturan'), ['Profil Saya', 'Profil Sekolah', 'Pengaturan Aplikasi', 'Permintaan Koreksi', 'Pemeliharaan Data']);
});

test('menu guru: Wali Kelas / Wali Siswa hanya bila ada penugasan, muncul sebelum Laporan', async () => {
  const me = GURU();
  const { d, w } = buat('dashboard-guru.html', me);
  assert.deepEqual(grup(d), ['Dashboard Guru', 'Tugas Mengajar', 'Perencanaan Pembelajaran', 'Pelaksanaan Pembelajaran', 'Presensi', 'Tugas dan Ujian', 'Penilaian', 'Tindak Lanjut', 'Pembinaan Siswa', 'Laporan', 'Komunikasi', 'Profil']);
  const side = d.getElementById('side');
  me.waliKelas.push('VIII A'); me.binaan.push({ nis: '1', nama: 'A', kelas: 'VII A' });
  d.dispatchEvent(new w.CustomEvent('sakti:page-ready'));
  const g = grup(d); assert.ok(g.indexOf('Wali Kelas') > 0 && g.indexOf('Wali Siswa') === g.indexOf('Wali Kelas') + 1 && g.indexOf('Wali Siswa') === g.indexOf('Laporan') - 1, g.join());
  assert.equal(d.getElementById('side'), side, 'sidebar tidak dibangun ulang saat menu berubah');
  assert.match(d.getElementById('prof').textContent, /Wali Kelas VIII A/);
});

test('menu siswa dan orang tua memuat semua halaman wajib', () => {
  const s = buat('dashboard-siswa.html', { role: 'siswa', nama: 'Siswa', foto: '', waliKelas: [], binaan: [] }).d;
  const t = [...s.querySelectorAll('#menuNav a')].map(a => a.textContent.trim());
  ['Materi Belajar', 'Daftar Tugas', 'Daftar Ujian', 'Nilai Saya', 'Rapor Digital', 'Riwayat Akademik', 'Ringkasan Perkembangan', 'Kekurangan Belajar', 'Rekomendasi Belajar', 'Remedial', 'Profil Saya'].forEach(x => assert.ok(t.includes(x), x));
  const o = buat('dashboard-orangtua.html', { role: 'wali_murid', nama: 'Ortu', foto: '', waliKelas: [], binaan: [], anak: [] }).d;
  const u = [...o.querySelectorAll('#menuNav a')].map(a => a.textContent.trim());
  ['Profil Anak', 'Kehadiran', 'Pelanggaran', 'Jadwal & Informasi', 'Rapor Digital Anak', 'Riwayat Akademik', 'Profil Orang Tua'].forEach(x => assert.ok(u.includes(x), x));
});

test('identitas dipisah: sekolah (sidebar), aplikasi SAKTI (modal), pengguna (profil)', () => {
  const { d, w } = buat('dashboard-admin.html', ADMIN);
  assert.equal(d.getElementById('tn').textContent, 'SMP Negeri 20 Konawe Selatan');   // nama sekolah di bilah atas
  assert.ok(d.querySelector('#top #tl img'), 'logo di bilah atas');
  assert.equal(d.querySelector('#side .sb-brand'), null, 'tidak ada kepala sekolah di atas profil sidebar');
  assert.equal(d.querySelector('#side .side-scroll').firstElementChild.id, 'prof');
  assert.equal(d.getElementById('prof').querySelector('.pn').textContent, 'Admin Uji');
  assert.match(d.getElementById('prof').textContent, /Admin Sekolah/);
  const m = d.getElementById('modalTentang');
  assert.equal(m.querySelector('#judulTentang').textContent, 'SAKTI');
  assert.equal(m.querySelector('.mt-judul h3').textContent, 'Sistem Administrasi Akademik Terpadu dan Informatif');
  assert.equal(m.querySelector('#tentangSekolah').textContent, 'SMP Negeri 20 Konawe Selatan');
  assert.match(m.textContent, /Komang Winastiyana, S\.Pd\., Gr\., M\.Pd\./);
  assert.ok(m.querySelector('img.foto-dev').src.endsWith('assets/image/GR001.jpg'));
  assert.doesNotMatch(m.textContent, /ADM\s*GURU/);
  w.SEKOLAH = { nama: 'Sekolah Baru', logo: 'https://contoh.id/logo.png' }; w.isiHeaderSidebar();   // setelah Profil Sekolah disimpan
  assert.equal(d.getElementById('tn').textContent, 'Sekolah Baru');
  assert.equal(d.querySelector('#tl img').src, 'https://contoh.id/logo.png');
  assert.equal(d.getElementById('tentangSekolah').textContent, 'Sekolah Baru');
});

test('navigasi sebagian: sidebar & topbar utuh, hanya #main berganti, judul/URL/menu aktif ikut', async () => {
  const { d, w, log, galat } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const side = d.getElementById('side'), top = d.getElementById('top');
  const link = [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === 'Data Guru');
  link.click();
  await tunggu(() => w.location.pathname.endsWith('/ADMIN/data-master/guru.html') && d.querySelector('#main h1'));
  await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  assert.equal(d.getElementById('side'), side); assert.equal(d.getElementById('top'), top);
  assert.equal(d.title, 'Data Guru — SAKTI'); assert.equal(d.getElementById('tn').textContent, 'SMP Negeri 20 Konawe Selatan');
  assert.equal(d.querySelectorAll('#menuNav a.on').length, 1); assert.equal(d.querySelector('#menuNav a.on').textContent.trim(), 'Data Guru');
  assert.equal(d.querySelectorAll('#menuNav details[open]').length, 1);
  assert.deepEqual({ ...log.leave.at(-1) }, { from: BASE + 'ADMIN/data-master/siswa.html', to: BASE + 'ADMIN/data-master/guru.html' });
  assert.deepEqual(galat, []);
});

test('akordeon: hanya satu kelompok terbuka; menu aktif dibuka otomatis', async () => {
  const { d } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const gs = [...d.querySelectorAll('#menuNav details')];
  assert.equal(gs.filter(x => x.open).length, 1); assert.equal(gs.find(x => x.open).querySelector('summary').textContent.trim(), 'Data Master');
  gs.find(x => x.querySelector('summary').textContent.trim() === 'Laporan').querySelector('summary').click();
  await tunggu(() => gs.filter(x => x.open).length === 1);
  assert.equal(gs.find(x => x.open).querySelector('summary').textContent.trim(), 'Laporan');
});

test('Back dan Forward browser memulihkan halaman; URL tetap sesuai', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const ke = async (nama, tag) => { [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === nama).click(); await tunggu(() => d.querySelector('#main h1')?.textContent === tag); };
  await ke('Data Guru', 'Data Guru'); await ke('Jadwal Pelajaran', 'Jadwal Pelajaran');
  w.history.back(); await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  assert.ok(w.location.pathname.endsWith('/data-master/guru.html')); assert.equal(d.querySelector('#menuNav a.on').textContent.trim(), 'Data Guru');
  w.history.back(); await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Siswa');
  w.history.forward(); await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  assert.ok(w.location.pathname.endsWith('/data-master/guru.html'));
});

test('CSS: global sekali, CSS halaman diganti (tidak menumpuk) dan tidak dimuat ganda saat kembali', async () => {
  const { d, w, log } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const css = () => [...d.querySelectorAll('link[rel~=stylesheet]')].map(l => l.href.replace(BASE, ''));
  assert.ok(css().includes('ADMIN/css/data-master.css'));
  const ke = async (nama, tag) => { [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === nama).click(); await tunggu(() => d.querySelector('#main h1')?.textContent === tag); };
  await ke('Jadwal Pelajaran', 'Jadwal Pelajaran');
  assert.ok(!css().includes('ADMIN/css/data-master.css'), 'CSS halaman lama dilepas'); assert.ok(css().includes('ADMIN/css/akademik.css'));
  for (let i = 0; i < 3; i++) { await ke('Data Siswa', 'Data Siswa'); await ke('Jadwal Pelajaran', 'Jadwal Pelajaran'); }
  const hitung = {}; css().forEach(c => hitung[c] = (hitung[c] || 0) + 1);
  assert.ok(Object.values(hitung).every(n => n === 1), JSON.stringify(hitung));
  ['assets/css/style.css', 'assets/css/ui-global.css', 'assets/css/tema.css'].forEach(g => assert.equal(css().filter(c => c === g).length, 1, g));
  assert.equal(css().filter(c => c.endsWith('sidebar.css')).length, 1);
});

test('JS: skrip file dimuat sekali walau halaman dikunjungi berulang; skrip inline terisolasi', async () => {
  const { d, w, log } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const ke = async (nama, tag) => { [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === nama).click(); await tunggu(() => d.querySelector('#main h1')?.textContent === tag); };
  for (let i = 0; i < 4; i++) { await ke('Data Guru', 'Data Guru'); await ke('Data Siswa', 'Data Siswa'); }
  const src = [...d.querySelectorAll('script[src]')].map(s => s.src); const dobel = src.filter((s, i) => src.indexOf(s) !== i);
  assert.deepEqual(dobel, [], 'skrip termuat ganda: ' + dobel.join(', '));
  const sebelumnya = log.dimuat.filter(x => x.endsWith('.js'));
  assert.equal(new Set(sebelumnya).size, sebelumnya.length, 'router memuat skrip yang sama dua kali');
});

test('siklus hidup: pembersih halaman berjalan, listener tidak menumpuk setelah kunjungan berulang', async () => {
  let jumlah = 0;
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN, { diBoot: w => { w.SAKTIPage.listen(w.document, 'uji:ping', () => jumlah++); w.SAKTIPage.interval(() => {}, 1e6); } });
  const ke = async (nama, tag) => { [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === nama).click(); await tunggu(() => d.querySelector('#main h1')?.textContent === tag); await jeda(15); };
  for (let i = 0; i < 5; i++) { await ke('Data Guru', 'Data Guru'); await ke('Data Siswa', 'Data Siswa'); }
  d.dispatchEvent(new w.Event('uji:ping'));
  assert.equal(jumlah, 1, 'hanya listener kunjungan terakhir yang boleh aktif');
});

test('penjaga keluar halaman (mis. ujian berlangsung): ditolak = tetap di tempat, diizinkan = pindah', async () => {
  const a = buat('ADMIN/data-master/siswa.html', ADMIN, { izin: false });
  await jeda(10); a.w.SAKTIPage.cegah(() => 'Ujian sedang berlangsung.');
  [...a.d.querySelectorAll('#menuNav a')].find(x => x.textContent.trim() === 'Data Guru').click(); await jeda(60);
  assert.ok(a.w.location.pathname.endsWith('/data-master/siswa.html')); assert.deepEqual(a.log.konfirm, ['Ujian sedang berlangsung.']);
  const b = buat('ADMIN/data-master/siswa.html', ADMIN, { izin: true });
  b.w.SAKTIPage.cegah(() => 'Ujian sedang berlangsung.');
  [...b.d.querySelectorAll('#menuNav a')].find(x => x.textContent.trim() === 'Data Guru').click();
  await tunggu(() => b.d.querySelector('#main h1')?.textContent === 'Data Guru');
});

test('kegagalan memuat: pesan di area utama, sidebar & topbar tetap bisa dipakai', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const side = d.getElementById('side');
  w.SAKTIRouter.go(BASE + 'ADMIN/akademik/hilang.html');
  await tunggu(() => d.querySelector('#main [role=alert]'));
  assert.match(d.querySelector('#main [role=alert]').textContent, /HTTP 404/);
  assert.equal(d.getElementById('side'), side); assert.ok(d.getElementById('top'));
  [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === 'Data Guru').click();
  await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
});

test('navigasi saling menyalip: hanya tujuan terakhir yang tampil', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN, { lambat: { 'ADMIN/data-master/guru.html': 120 } });
  w.SAKTIRouter.go(BASE + 'ADMIN/data-master/guru.html'); await jeda(10); w.SAKTIRouter.go(BASE + 'ADMIN/akademik/jadwal.html');
  await tunggu(() => d.querySelector('#main h1')?.textContent === 'Jadwal Pelajaran'); await jeda(200);
  assert.equal(d.querySelector('#main h1').textContent, 'Jadwal Pelajaran'); assert.ok(w.location.pathname.endsWith('/akademik/jadwal.html'));
});

test('tautan ke halaman masuk/publik tidak dicegat (dimuat penuh)', () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const a = d.createElement('a'); a.href = BASE + 'login.html'; d.getElementById('main').appendChild(a);
  const ev = new w.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }); a.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, false);
});

test('laci HP: tombol Menu membuka, memilih menu menutup, Escape menutup', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const s = d.getElementById('side'), m = d.getElementById('menu');
  m.click(); assert.ok(s.classList.contains('open')); assert.equal(m.getAttribute('aria-expanded'), 'true');
  d.getElementById('sideBack').click(); assert.ok(!s.classList.contains('open'));
  m.click(); [...d.querySelectorAll('#menuNav a')].find(a => a.textContent.trim() === 'Data Guru').click();
  assert.ok(!s.classList.contains('open'), 'menu dipilih -> laci menutup');
  await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  m.click(); d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); assert.ok(!s.classList.contains('open'));
});

test('pencarian menu menyaring dan memulihkan akordeon', () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  assert.equal(d.getElementById('menuCariBox').hidden, false);
  const i = d.getElementById('menuCari'); i.value = 'rapor'; i.dispatchEvent(new w.Event('input'));
  const tampak = [...d.querySelectorAll('#menuNav .grp-isi a')].filter(a => !a.hidden && !a.closest('details').hidden).map(a => a.textContent.trim());
  assert.ok(tampak.includes('Penerbitan Rapor')); assert.ok(!tampak.includes('Data Guru'));
  i.value = 'zzzz'; i.dispatchEvent(new w.Event('input')); assert.equal(d.getElementById('menuKosong').hidden, false);
  i.value = ''; i.dispatchEvent(new w.Event('input')); assert.equal(d.querySelectorAll('#menuNav details[open]').length, 1);
});

test('meta description & canonical mengikuti halaman tujuan', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const head = d.head; head.insertAdjacentHTML('beforeend', '<meta name="description" content="lama"><link rel="canonical" href="http://x/lama">');
  w.SAKTIRouter.go(BASE + 'ADMIN/data-master/guru.html'); await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  assert.equal(head.querySelector('meta[name=description]'), null); assert.equal(head.querySelector('link[rel=canonical]'), null);
});

test('periode: lencana aktif tampil; admin menuju Periode Akademik; arsip hanya bila ada periode ditutup', async () => {
  const { d, w } = buat('dashboard-admin.html', ADMIN, { periode: [{ id: '2025/2026_genap', ta: '2025/2026', sem: 'genap', status: 'ditutup' }] });
  assert.equal(d.getElementById('per').textContent, '2026/2027 · GANJIL'); assert.ok(d.getElementById('per').classList.contains('klik'));
  await tunggu(() => !d.getElementById('arsip').hidden); assert.match(d.getElementById('arsip').textContent, /2025\/2026/);
  d.getElementById('per').click(); await tunggu(() => w.location.pathname.endsWith('/akademik/periode.html'));
  await tunggu(() => d.querySelector('#main h1')?.textContent === 'Periode Akademik');
  const g = buat('dashboard-guru.html', GURU()); assert.ok(!g.d.getElementById('per').classList.contains('klik'));
});

test('style milik skrip lain (mis. tema-aksen) tidak dihapus router', async () => {
  const { d, w } = buat('ADMIN/data-master/siswa.html', ADMIN);
  const st = d.createElement('style'); st.id = 'tema-aksen'; d.head.appendChild(st);
  w.SAKTIRouter.go(BASE + 'ADMIN/data-master/guru.html'); await tunggu(() => d.querySelector('#main h1')?.textContent === 'Data Guru');
  assert.ok(d.getElementById('tema-aksen'));
});

test('halaman detail tetap menandai menu induk', () => {
  const { d } = buat('GURU/tugas/hasil-tugas.html', GURU());
  assert.equal(d.querySelector('#menuNav a.on').textContent.trim(), 'Daftar Tugas');
});
