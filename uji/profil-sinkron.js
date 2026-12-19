'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const writes = [], data = {
  'sagu_siswa/12345678': { nis: '12345678', nama: 'Nama Lama', kelas: 'VII A', jk: 'L', agama: 'Islam', hp: '081234567890', nokk: '7404010101010001' }
};
const docs = {};
function ref(name, id) {
  return {
    id, path: name + '/' + id,
    get: async () => ({ exists: !!data[name + '/' + id], data: () => data[name + '/' + id] }),
    update: async v => { writes.push({ op: 'update', path: name + '/' + id, data: v }); data[name + '/' + id] = { ...(data[name + '/' + id] || {}), ...v }; },
    set: async (v, opt) => { writes.push({ op: 'set', path: name + '/' + id, data: v, opt }); data[name + '/' + id] = { ...(data[name + '/' + id] || {}), ...v }; },
    delete: async () => writes.push({ op: 'delete', path: name + '/' + id })
  };
}
const db = {
  collection(name) {
    return {
      doc: id => ref(name, id),
      where: (...args) => ({ get: async () => ({ docs: (docs[name] || []).filter(d => !args.length || d.data()[args[0]] === args[2]).map(d => ({ ...d, ref: ref(name, d.id) })) }) })
    };
  },
  batch() { return { set() {}, update() {}, delete() {}, commit: async () => {} }; }
};
function firestore() { return db; }
firestore.FieldValue = { serverTimestamp: () => 'SERVER_TIMESTAMP' };
const common = {
  window: {}, console,
  firebase: { firestore },
  ImpUmum: { normHp(v) { let s = String(v || '').replace(/[\s().-]/g, ''); if (s.startsWith('+62')) s = '0' + s.slice(3); else if (s.startsWith('62')) s = '0' + s.slice(2); else if (/^8\d+$/.test(s)) s = '0' + s; return s; } },
  Memo: { buang() {} },
  TA: () => '2026/2027', SEM: () => '1', hariIni: () => '2026-12-18',
  rambatSiswa: async () => 0
};

(async () => {
  const sc = { ...common };
  vm.createContext(sc);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/siswa-umum.js'), 'utf8'), sc);
  const siswa = { uid: 'uid-siswa', role: 'siswa', nis: '12345678', nama: 'Nama Lama' };
  await sc.window.SiswaUmum.sinkronProfil(siswa, '12345678', { nama: 'Nama Baru', jk: 'P', agama: 'Islam', hp: '+6281234567890', foto: 'https://contoh.id/foto.jpg' });
  assert(writes.some(x => x.path === 'sagu_siswa/12345678' && x.op === 'update'));
  assert(writes.some(x => x.path === 'sagu_users/uid-siswa' && x.data.nama === 'Nama Baru' && x.data.foto));
  assert(writes.some(x => x.path === 'sagu_sinkron/siswa_12345678' && x.data.jenis === 'siswa'));

  // Orang tua hanya memperbarui salinan anak di dokumen users miliknya sendiri.
  writes.length = 0;
  const ortu = { uid: 'uid-ortu', role: 'wali_murid', anak: [{ nis: '12345678', nama: 'Nama Lama', kelas: 'VII A' }] };
  await sc.window.SiswaUmum.sinkronProfil(ortu, '12345678', { nama: 'Nama Anak Baru', jk: 'P', agama: 'Islam', hp: '081234567891' });
  assert(writes.some(x => x.path === 'sagu_users/uid-ortu' && Array.isArray(x.data.anak)));
  assert(!writes.some(x => x.path.startsWith('sagu_users/') && x.path !== 'sagu_users/uid-ortu'));

  writes.length = 0;
  const gc = { ...common };
  vm.createContext(gc);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/guru-umum.js'), 'utf8'), gc);
  const guru = { uid: 'uid-guru', role: 'guru', nama: 'Guru Lama', nip: '1980010120000001', hp: '081234567890', guruDocId: '1980010120000001' };
  await gc.window.GuruUmum.sinkronProfil(guru, { nama: 'Guru Baru', nip: '1980010120000002', hp: '081234567891', foto: 'https://contoh.id/guru.jpg' });
  assert(writes.some(x => x.path === 'sagu_users/uid-guru' && x.data.nama === 'Guru Baru'));
  assert(writes.some(x => x.path === 'sagu_guru/1980010120000001' && x.data.nip === '1980010120000002'));
  assert(writes.some(x => x.path === 'sagu_sinkron/guru_uid-guru' && x.data.jenis === 'guru'));
  console.log('LULUS: sinkron profil siswa, orang tua, guru, dan antrian tanpa mengubah email/ID dokumen guru.');
})().catch(e => { console.error(e); process.exitCode = 1; });
