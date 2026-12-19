'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/siswa-umum.js'), 'utf8');
let reads = 0, commits = 0, writes = [];
const docs = [{ id: '11111111', data: () => ({ nis: '11111111', nama: 'Siswa Lama', kelas: 'VII A', jk: 'L', nokk: '7404010101010001' }) }];
const db = {
  collection(name) {
    return {
      get: async () => { if (name === 'sagu_siswa') reads++; return { docs }; },
      doc: id => ({ id, path: name + '/' + id })
    };
  },
  batch() {
    return {
      set(ref, data, opt) { writes.push({ op: 'set', ref, data, opt }); },
      delete(ref) { writes.push({ op: 'delete', ref }); },
      commit: async () => { commits++; return true; }
    };
  }
};
function firestore() { return db; }
firestore.FieldValue = { serverTimestamp: () => 'SERVER_TIMESTAMP' };
let rambatCount = 0, kelasCount = 0, aksesCount = 0;
const ctx = {
  window: {}, console,
  firebase: { firestore },
  ImpUmum: { normHp(v) { let s = String(v || '').replace(/[\s().-]/g, ''); if (s.startsWith('+62')) s = '0' + s.slice(3); else if (s.startsWith('62')) s = '0' + s.slice(2); else if (/^8\d+$/.test(s)) s = '0' + s; return s; } },
  Rel: { kelasId: k => k === 'VII A' ? 'VII_A' : '', cap: (c, d) => d },
  TA: () => '2026/2027', SEM: () => '1', hariIni: () => '2026-12-18',
  Memo: { buang() {} }, rambatSiswa: async () => { rambatCount++; return 1; },
  Sinkron: { dipakai: async () => [] }
};
ctx.window.KKIndeks = { sinkronKK() {} };
ctx.window.sinkronKelas = async () => { kelasCount++; };
ctx.window.syncAkses = async () => { aksesCount++; };
vm.createContext(ctx); vm.runInContext(source, ctx);
const S = ctx.window.SiswaUmum;
assert(S, 'SiswaUmum global tersedia');
const valid = S.olah({ nis: "'1234567890", nama: '  Komang   Siswa ', kelas: 'vii a', jk: 'Laki-laki', agama: 'Protestan', nokk: "'7404010101010001", hp: '+6281234567890' }, new Map([['VIIA', 'VII A']]));
assert.deepStrictEqual(JSON.parse(JSON.stringify(valid.rec)), {
  nis: '1234567890', nama: 'Komang Siswa', kelas: 'VII A', jk: 'L', agama: 'Kristen', nokk: '7404010101010001', hp: '081234567890'
});
assert.strictEqual(S.normKk("'7404 0101-0101.0001"), '7404010101010001');
assert.match(S.olah({ nis: '123', nama: 'Nama', kelas: 'VII A', jk: 'L', nokk: '7404010101010001' }).galat, /4–20/);
assert.match(S.olah({ nis: '12345678', nama: 'A', kelas: 'VII A', jk: 'L', nokk: '7404010101010001' }).galat, /minimal 2/);
assert.match(S.olah({ nis: '12345678', nama: 'Nama', kelas: '', jk: 'L', nokk: '7404010101010001' }).galat, /Kelas wajib/);
assert.match(S.olah({ nis: '12345678', nama: 'Nama', kelas: 'VII A', jk: 'X', nokk: '7404010101010001' }).galat, /L\/P/);
assert.match(S.olah({ nis: '12345678', nama: 'Nama', kelas: 'VII A', jk: 'L', nokk: '7,40E+15' }).galat, /notasi ilmiah/);
assert.match(S.olah({ nis: '12345678', nama: 'Nama', kelas: 'VII A', jk: 'L', nokk: '123' }).galat, /16 digit/);
assert.match(S.olah({ nis: '12345678', nama: 'Nama', kelas: 'VII A', jk: 'L', nokk: '7404010101010001', hp: '123' }).galat, /No Hp tidak valid/);

(async () => {
  const ix = await S.muatIndeks();
  assert.strictEqual(reads, 1, 'muatIndeks membaca koleksi siswa tepat satu kali');
  assert(ix.petaNis.has('11111111'));
  assert.strictEqual(ix.petaKelas.get('VIIA'), 'VII A');
  const baru = S.terapkan(ix, { nis: '1234567890', nama: 'Nama Siswa', kelas: 'VII A', jk: 'P', agama: 'Islam', nokk: '7404010101010001' });
  assert.strictEqual(baru.status, 'baru'); assert.strictEqual(baru.tulis.id, '1234567890');
  ix.petaNis.set('1234567890', { id: '1234567890', d: baru.tulis.baru });
  assert.strictEqual(S.terapkan(ix, { nis: '1234567890', nama: 'Nama Siswa', kelas: 'VII A', jk: 'P', agama: 'Islam', nokk: '7404010101010001' }).status, 'tetap');
  const pindah = S.terapkan(ix, { nis: '1234567890', nama: 'Nama Siswa Baru', kelas: 'VIII A', jk: 'P', agama: 'Islam', nokk: '7404010101010001' });
  assert.strictEqual(pindah.status, 'ubah'); assert.strictEqual(pindah.rambat.nis, '1234567890');
  assert.strictEqual(pindah.tulis.data.riwayatKelas[0].kelas, 'VII A');
  assert.strictEqual(pindah.tulis.data.riwayatKelas[0].kelasId, 'VII_A');
  assert.strictEqual(pindah.tulis.baru.kelas, 'VIII A');
  const saved = await S.simpan([pindah.tulis]);
  assert.strictEqual(saved.ditulis, 1); assert.strictEqual(saved.rambatGagal, 0);
  assert.strictEqual(commits, 1); assert.strictEqual(rambatCount, 1);
  assert.strictEqual(aksesCount, 1, 'perubahan kelas memicu sinkron akses');
  assert.strictEqual(kelasCount, 1, 'kelas baru memicu sinkron kelas');
  await S.hapus({ id: '11111111', nis: '11111111', nokk: '7404010101010001', nama: 'Siswa Lama', kelas: 'VII A' });
  assert.strictEqual(commits, 2, 'hapus memakai batch');
  assert(writes.some(x => x.op === 'delete' && x.ref.path === 'sagu_siswa/11111111'));
  console.log('LULUS: SiswaUmum validasi, No KK E+, indeks satu baca, tambah/tetap/ubah, riwayat, batch, rambat, sinkron akses, dan hapus.');
})().catch(e => { console.error(e); process.exitCode = 1; });
