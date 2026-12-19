'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// Uji fungsi remedial bersama (dipakai Penilaian dan Rapor).
const utilWrites = [];
const utilCtx = vm.createContext({ document: {}, console, Date, Math, Set, Map, ME: { uid: 'guru-uji', nama: 'Guru Uji' }, TA: () => '2026/2027', SEM: () => 'Ganjil', DB: { chk() {}, log() {} }, fs: { collection: c => ({ doc: id => ({ collection: c, id }) }), batch: () => ({ set(ref, data) { utilWrites.push({ ref, data }); }, async commit() {} }) } });
const utilSrc = fs.readFileSync(path.join(root, 'assets/js/util.js'), 'utf8') + '\nglobalThis.__remedial = terapkanRemedialNilai; globalThis.__saveMany = simpanBanyak;';
vm.runInContext(utilSrc, utilCtx, { filename: 'assets/js/util.js' });
const applyRem = utilCtx.__remedial;
const student = { id: 'NIS001', nis: 'NIS001', nama: 'Siswa A' };
const original = [{ jenis: 'Sumatif', tp: 'UH 1', nilai: 50 }, { jenis: 'Sumatif', tp: 'UH 2', nilai: 90 }];
const rem = [
  { siswaId: 'NIS001', nis: 'NIS001', mapel: 'Matematika', bab: 'BAB 1', nilai: 88, status: 'Selesai' },
  { siswaId: 'NIS999', nis: 'NIS999', mapel: 'Matematika', bab: 'BAB 1', nilai: 100, status: 'Selesai' },
  { siswaId: 'NIS001', nis: 'NIS001', mapel: 'Matematika', bab: 'BAB 2', nilai: 70, status: 'Selesai' },
  { siswaId: 'NIS001', nis: 'NIS001', mapel: 'Matematika', bab: 'BAB 1', nilai: 99, status: 'Belum' }
];
const result = applyRem(original, student, rem, 80, 'Matematika');
assert.equal(result.rows[0].nilai, 80, 'remedial dibatasi KKTP');
assert.equal(result.rows[1].nilai, 90, 'nilai UH yang lebih tinggi tidak diturunkan');
assert.equal(original[0].nilai, 50, 'nilai asli tidak diubah');
assert.equal(result.info.length, 1, 'hanya remedial selesai untuk siswa/mapel/bab yang cocok diterapkan');
(async () => {
  const full = await utilCtx.__saveMany('nilai', [{ id: 'uji-nilai', d: { kelas: 'VII A', mapel: 'Matematika', jenis: 'Formatif', tp: 'LM 1 - TG 1', nis: 'NIS001', nilai: 90 } }]);
  assert.equal(full[0].ta, '2026/2027', 'penulisan massal mengembalikan tahun pelajaran');
  assert.equal(full[0].sem, 'Ganjil', 'penulisan massal mengembalikan semester');
  assert.equal(full[0].guruId, 'guru-uji', 'penulisan massal mengembalikan pemilik dokumen');
  assert.equal(utilWrites[0].data.ta, '2026/2027', 'field periode ikut ditulis ke Firestore');
})().catch(err => { console.error(err); process.exitCode = 1; });

// Uji kontrak jembatan nilai online dengan Firestore tiruan minimal.
const records = [];
const writes = [];
const cache = [];
const memo = { ubah(col, fn) { const next = fn(cache.map(x => ({ ...x }))); cache.splice(0, cache.length, ...next); } };
const ctx = vm.createContext({
  window: {}, console,
  TA: () => '2026/2027', SEM: () => 'Ganjil',
  sid: (...parts) => parts.join('_').replace(/[\/\s]+/g, '-'),
  DB: { async list(col) { assert.equal(col, 'nilai'); return records.map(x => ({ ...x })); } },
  Memo: memo,
  firebase: { firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TIME' } } },
  simpanBanyak: async (col, items) => {
    assert.equal(col, 'nilai');
    const saved = [];
    for (const item of items) {
      const data = { ...item.d, id: item.id, guruId: 'guru-1', guru: 'Guru Uji', ta: '2026/2027', sem: 'Ganjil' };
      writes.push({ ...data }); saved.push(data);
      const at = records.findIndex(x => x.id === item.id);
      if (at >= 0) records[at] = data; else records.push(data);
    }
    return saved;
  }
});
vm.runInContext(fs.readFileSync(path.join(root, 'assets/js/nilai-online.js'), 'utf8'), ctx, { filename: 'assets/js/nilai-online.js' });
(async () => {
  const api = ctx.window.SAGUNilaiOnline;
  assert.ok(api && typeof api.simpan === 'function' && typeof api.pasang === 'function');
  await api.simpan({ sumber: 'tugas', sumberId: 'tugas-1', ta: '2026/2027', sem: 'Ganjil', tujuan: 'Formatif|LM 1 - TG 1', nis: 'NIS001', nama: 'Siswa A', kelas: 'VII A', mapel: 'Matematika', judul: 'Latihan 1', nilai: 85 });
  assert.equal(records.length, 1, 'satu nilai online menghasilkan satu dokumen akademik');
  assert.equal(records[0].ta, '2026/2027');
  assert.equal(records[0].sem, 'Ganjil');
  assert.equal(records[0].jenis, 'Formatif');
  assert.equal(records[0].tp, 'LM 1 - TG 1');
  assert.equal(records[0].sumberId, 'tugas-1');
  assert.equal(records[0].nilai, 85);

  // Nilai dari sumber yang sama memperbarui dokumen yang sama, bukan membuat duplikat.
  await api.simpan({ sumber: 'tugas', sumberId: 'tugas-1', ta: '2026/2027', sem: 'Ganjil', tujuan: 'Formatif|LM 1 - TG 1', nis: 'NIS001', nama: 'Siswa A', kelas: 'VII A', mapel: 'Matematika', judul: 'Latihan 1', nilai: 90 });
  assert.equal(records.length, 1);
  assert.equal(records[0].nilai, 90);

  // Sumber lain tidak boleh menimpa diam-diam.
  await assert.rejects(() => api.simpan({ sumber: 'tugas', sumberId: 'tugas-2', ta: '2026/2027', sem: 'Ganjil', tujuan: 'Formatif|LM 1 - TG 1', nis: 'NIS001', nama: 'Siswa A', kelas: 'VII A', mapel: 'Matematika', judul: 'Latihan 2', nilai: 70 }), /sumber lain/);
  assert.equal(records[0].nilai, 90);

  // Ujian dipetakan ke UH dan memakai periode yang sama.
  await api.simpan({ sumber: 'ujian', sumberId: 'ujian-1', ta: '2026/2027', sem: 'Ganjil', tujuan: 'Sumatif|UH 1', nis: 'NIS001', nama: 'Siswa A', kelas: 'VII A', mapel: 'Matematika', judul: 'UH 1', nilai: 78 });
  assert.equal(records.length, 2);
  assert.equal(records[1].jenis, 'Sumatif');
  assert.equal(records[1].tp, 'UH 1');
  assert.equal(records[1].ta, '2026/2027');
  assert.equal(records[1].sem, 'Ganjil');
  await assert.rejects(() => api.simpan({ sumber: 'tugas', sumberId: 'tugas-lama', ta: '2025/2026', sem: 'Genap', tujuan: 'Formatif|LM 1 - TG 1', nis: 'NIS002', nama: 'Siswa B', kelas: 'VII A', mapel: 'Matematika', judul: 'Tugas lama', nilai: 60 }), /berbeda dari periode pilihan/);

  assert.ok(api.opsi('tugas').includes('Formatif|LM 1 - TG 1'), 'opsi tugas tersedia');
  console.log('LULUS: uji kontrak integrasi nilai, periode, cache, dan remedial.');
})().catch(err => { console.error(err); process.exitCode = 1; });
