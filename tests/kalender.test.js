/* Uji Kalender Pendidikan: cekHari(), WITA, hariLibur(), JurnalJadwal.susun, parser impor.
   DATA LIBUR DI SINI ADALAH FIXTURE UJI (bukan data libur resmi). Aplikasi tidak memuat tanggal libur bawaan. */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const baca = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function sandbox({ periode, kalender, hari = 6, ta = '2026/2027', sem = 'Genap' }) {
  const ctx = vm.createContext({ console, Intl, Date, Math, JSON, Set, Map, Promise, String, Number, Object, Array, RegExp, isNaN, parseInt,
    ME: { role: 'guru', uid: 'g1', nama: 'Guru', pairs: [] }, AKTIF: { ta, sem },
    Periode: { tampil: () => ({ ta, sem }), lihat: () => null, label: (a, b) => a + ' ' + b }, idPeriode: (a, b) => a.replace('/', '-') + '_' + b.toUpperCase(),
    DB: { list: async c => c === 'kalender' ? kalender : c === 'periode' ? periode : [] } });
  vm.runInContext(baca('assets/js/util.js'), ctx);
  vm.runInContext(baca('assets/js/jurnal-jadwal.js'), ctx);
  return ctx;
}
const PERIODE_GENAP = { id: '2026-2027_GENAP', ta: '2026/2027', sem: 'Genap', tglMulai: '2027-01-05', tglMulaiBelajar: '2027-01-05', tglSelesaiBelajar: '2027-06-19', tglSelesai: '2027-06-26', hariSekolah: 6 };
const KAL = [
  { id: 'a', tanggal: '2026-12-20', sampai: '2027-01-03', jenis: 'Libur semester', ket: 'Libur semester Ganjil' },
  { id: 'b', tanggal: '2027-01-27', sampai: '', jenis: 'Libur', tipe: 'nasional', ket: 'Tanggal merah (fixture uji)' },
  { id: 'c', tanggal: '2027-02-10', sampai: '', jenis: 'Libur', tipe: 'sekolah', ket: 'Rapat guru' },
  { id: 'd', tanggal: '2027-03-01', sampai: '', jenis: 'Ujian', ket: 'Ujian tetap hari efektif' },
];
const ck = async (opsi, t) => { const c = sandbox(opsi); await vm.runInContext('Kalender.siap()', c); return vm.runInContext(`cekHari('${t}')`, c); };
const dasar = { periode: [PERIODE_GENAP], kalender: KAL };

test('23/12/2026: bukan hari efektif (libur semester)', async () => {
  const r = await ck(dasar, '2026-12-23'); assert.equal(r.efektif, false); assert.equal(r.tipe, 'semester'); assert.match(r.alasan, /Libur semester/);
});
test('23/12/2026 tanpa agenda libur: tetap bukan efektif karena belum mulai belajar', async () => {
  const r = await ck({ periode: [PERIODE_GENAP], kalender: [] }, '2026-12-23'); assert.equal(r.efektif, false); assert.equal(r.tipe, 'belum_mulai'); assert.match(r.alasan, /belum dimulai/);
});
test('05/01/2027 (tanggal mulai belajar): hari efektif', async () => {
  const r = await ck(dasar, '2027-01-05'); assert.equal(r.efektif, true); assert.equal(r.alasan, '');
});
test('hari Minggu, tanggal merah, libur tambahan, hari biasa', async () => {
  assert.deepEqual([(await ck(dasar, '2027-01-10')).efektif, (await ck(dasar, '2027-01-10')).alasan], [false, 'Hari Minggu']);
  const m = await ck(dasar, '2027-01-27'); assert.equal(m.efektif, false); assert.equal(m.tipe, 'nasional');
  const t = await ck(dasar, '2027-02-10'); assert.equal(t.efektif, false); assert.equal(t.alasan, 'Rapat guru'); assert.equal(t.tipe, 'sekolah');
  assert.equal((await ck(dasar, '2027-01-12')).efektif, true);
  assert.equal((await ck(dasar, '2027-03-01')).efektif, true, 'jenis Ujian tidak dianggap libur');
});
test('rentang libur: awal, tengah, akhir, dan sehari setelahnya', async () => {
  for (const t of ['2026-12-20', '2026-12-31', '2027-01-03']) assert.equal((await ck(dasar, t)).efektif, false, t);
  assert.equal((await ck(dasar, '2027-01-04')).efektif, false, 'masih sebelum mulai belajar');
});
test('5 hari vs 6 hari sekolah (Sabtu)', async () => {
  assert.equal((await ck({ ...dasar, periode: [{ ...PERIODE_GENAP, hariSekolah: 6 }] }, '2027-01-09')).efektif, true);
  const r = await ck({ ...dasar, periode: [{ ...PERIODE_GENAP, hariSekolah: 5 }] }, '2027-01-09'); assert.equal(r.efektif, false); assert.match(r.alasan, /5 hari/);
});
test('sesudah selesai belajar', async () => {
  const r = await ck(dasar, '2027-06-21'); assert.equal(r.efektif, false); assert.equal(r.tipe, 'selesai');
});
test('tanggal belum diatur: peringatan untuk admin; fallback ke tanggal semester', async () => {
  const c = sandbox({ periode: [{ id: '2026-2027_GENAP', tglMulai: '2027-01-05', tglSelesai: '2027-06-26' }], kalender: [] });
  await vm.runInContext('Kalender.siap()', c);
  const k = vm.runInContext('Kalender.kekurangan()', c); assert.ok(k.some(x => /mulai belajar belum diisi/.test(x)) && k.some(x => /selesai belajar belum diisi/.test(x)) && k.some(x => /hari sekolah/i.test(x)));
  assert.equal(vm.runInContext("cekHari('2026-12-23').efektif", c), false);
  const kosong = sandbox({ periode: [], kalender: [] }); await vm.runInContext('Kalender.siap()', kosong);
  assert.ok(vm.runInContext('Kalender.kekurangan()', kosong).some(x => /belum ada/.test(x)));
});
test('hariLibur() lama kini bersumber dari cekHari (Libur semester ikut dihitung)', async () => {
  const c = sandbox(dasar); const lb = await vm.runInContext('hariLibur()', c);
  assert.ok(lb('2026-12-23')); assert.equal(lb('2027-01-12'), null); assert.ok(lb('2027-01-10'));
});
test('waktu WITA, bukan zona waktu perangkat', () => {
  const c = sandbox(dasar);
  const h = iso => vm.runInContext(`hariIni(new Date('${iso}'))`, c), m = iso => vm.runInContext(`menitSekarang(new Date('${iso}'))`, c);
  assert.equal(h('2026-12-23T15:59:00Z'), '2026-12-23'); assert.equal(h('2026-12-23T16:00:00Z'), '2026-12-24');
  assert.equal(h('2026-12-22T17:00:00Z'), '2026-12-23'); assert.equal(m('2026-12-23T00:30:00Z'), 8 * 60 + 30);
  assert.equal(vm.runInContext("hariKe('2026-12-23')", c), 3); assert.equal(vm.runInContext("namaHariDari('2027-01-10')", c), 'Minggu');
});
test('skenario dashboard: jam jadwal 16-23/12/2026 tidak dihitung "jurnal belum diisi"', async () => {
  const c = sandbox(dasar); const lb = await vm.runInContext('hariLibur()', c);
  c.jadwal = [{ guruId: 'g1', hari: 'Rabu', kelas: '8A', mapel: 'Informatika', jam: '1-2', pid: 'p1' }, { guruId: 'g1', hari: 'Selasa', kelas: '8B', mapel: 'Informatika', jam: '3-4', pid: 'p2' }]; c.lb = lb;
  const n = vm.runInContext("JurnalJadwal.susun(jadwal, lb, '2026-12-16', '2026-12-23').length", c); assert.equal(n, 0);
  const aktif = vm.runInContext("JurnalJadwal.susun(jadwal, t=>null, '2026-12-16', '2026-12-23').length", c); assert.ok(aktif > 0, 'tanpa kalender, jadwal tetap muncul (inilah bug awal)');
  const jan = vm.runInContext("JurnalJadwal.susun(jadwal, lb, '2027-01-05', '2027-01-12').length", c); assert.ok(jan > 0, 'setelah mulai belajar jadwal dihitung');
});
test('Kalender.hitung: hari efektif dalam rentang', async () => {
  const c = sandbox(dasar); await vm.runInContext('Kalender.siap()', c);
  assert.equal(vm.runInContext("Kalender.hitung('2027-01-04','2027-01-10')", c), 5, 'Selasa-Sabtu efektif, Senin 4 Jan sebelum mulai, Minggu libur');
});
test('parser tanggal impor: format sah diterima, ambigu/salah ditolak', () => {
  const src = baca('ADMIN/js/akademik.js'), a = src.indexOf('const kBulan'), b = src.indexOf('\n}\n', src.indexOf('function kParseTgl')) + 3;
  const c = vm.createContext({}); vm.runInContext(src.slice(a, b), c);
  const p = v => vm.runInContext(`kParseTgl(${JSON.stringify(v)})`, c);
  assert.equal(p('2026-12-25'), '2026-12-25'); assert.equal(p('25/12/2026'), '2026-12-25'); assert.equal(p('5-1-2027'), '2027-01-05'); assert.equal(p('25 Desember 2026'), '2026-12-25');
  assert.equal(p(''), ''); assert.equal(p('31/02/2027'), null); assert.equal(p('12/25/26'), null); assert.equal(p('besok'), null);
});
test('statis: materi & TP bebas periode; kalender & periode hanya admin yang menulis', () => {
  const fc = baca('assets/js/firebase-config.js'), rules = baca('firestore.rules');
  assert.match(fc, /periodeBebas = c => BEBAS\.includes\(c\)/);
  assert.doesNotMatch(fc.slice(fc.indexOf('const PERIODE_SERVER'), fc.indexOf('const periodeServerAktif')), /'materi'|'tp'/);
  assert.match(rules, /allow write: if c in \[[^\]]*'sakti_kalender'[^\]]*'sakti_periode'\]&&sadm\(\)/);
  assert.doesNotMatch(rules.split('\n').find(l => /c in \['sakti_materi','sakti_tujuan_pembelajaran'\]&&\(sadm\(\)\|\|\(sguru\(\)/.test(l)) || '', /periodeTutup/);
});
