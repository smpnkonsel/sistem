'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const calls = { rambat: [], classUpdates: [], deleted: [] };
const queue = [
  { id: 'siswa_123', data: { jenis: 'siswa', nis: '12345678', nama: 'Siswa Baru', kelas: 'VIII A', lamaNama: 'Siswa Lama' } },
  { id: 'guru_uid', data: { jenis: 'guru', uid: 'uid-guru', nama: 'Guru Baru' } }
];
const kelas = [{ id: 'VIII_A', data: () => ({ waliId: 'uid-guru', wali: 'Guru Lama' }), ref: { update: async d => calls.classUpdates.push(d) } }];
const fakeFs = {
  collection(name) {
    if (name === 'sinkron' || name === 'sagu_sinkron') return { limit: n => ({ get: async () => ({ size: Math.min(queue.length, n), empty: queue.length === 0, docs: queue.slice(0, n).map(x => ({ id: x.id, data: () => x.data, ref: { delete: async () => { calls.deleted.push(x.id); queue.splice(queue.indexOf(x), 1); } } })) }) }) };
    if (name === 'kelas' || name === 'sagu_kelas') return { where: () => ({ get: async () => ({ docs: kelas }) }) };
    throw new Error('Koleksi tak terduga: ' + name);
  },
  batch() { const ops=[]; return { update: (r,d) => ops.push([r,d]), commit: async () => { for(const [r,d] of ops) await r.update(d); } }; }
};
const badge = { hidden: false, textContent: '' };
const ctx = {
  console, fs: fakeFs, ADM: () => true, Memo: { buang() {} },
  rambatSiswa: async (...a) => { calls.rambat.push(a); },
  document: { getElementById: () => badge, createElement: () => ({ style: {}, hidden: false }), body: { append() {} } }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../ADMIN/js/sinkron.js'), 'utf8'), ctx);
(async () => {
  const S = vm.runInContext('Sinkron', ctx);
  const h = await S.prosesAntrianProfil();
  assert.strictEqual(h.dibaca, 2);
  assert.strictEqual(h.diproses, 2);
  assert.strictEqual(h.gagal.length, 0);
  assert.strictEqual(calls.rambat.length, 1);
  assert.strictEqual(calls.rambat[0][0], '12345678');
  assert.strictEqual(JSON.stringify(calls.rambat[0][1]), JSON.stringify({ nama: 'Siswa Baru', kelas: 'VIII A' }));
  assert.strictEqual(calls.classUpdates[0].wali, 'Guru Baru');
  assert.deepStrictEqual(calls.deleted.sort(), ['guru_uid', 'siswa_123']);
  console.log('LULUS: pemroses antrian profil merambat siswa, memperbarui wali kelas, dan menghapus antrean berhasil.');
})().catch(e => { console.error(e); process.exitCode = 1; });
