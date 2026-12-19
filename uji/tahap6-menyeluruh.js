'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const guruSrc = read('assets/js/guru-umum.js');
const siswaSrc = read('assets/js/siswa-umum.js');
const importGuru = read('ADMIN/js/import-guru.js');
const importSiswa = read('ADMIN/js/import-siswa.js');
const master = read('ADMIN/js/data-master.js');
const helper = read('assets/js/helper.js');
const sinkron = read('ADMIN/js/sinkron.js');
const setting = read('ADMIN/js/pengaturan.js');
const firebaseConfig = read('assets/js/firebase-config.js');
const cacheSrc = read('assets/js/cache.js');

// Kontrak: manual dan impor harus melalui mesin validasi/penulisan yang sama.
assert(/GuruUmum\.terapkan\(ix,\s*d\)/.test(master));
assert(/GuruUmum\.simpan\(q\.daftar\(\)\)/.test(master));
assert(/GuruUmum\.terapkan\(ix,raw\)/.test(importGuru));
assert(/GuruUmum\.simpan\(q\.daftar\(\)\)/.test(importGuru));
assert(/SiswaUmum\.terapkan\(ix,d\)/.test(helper));
assert(/SiswaUmum\.simpan\(\[hasil\.tulis\]\)/.test(helper));
assert(/SiswaUmum\.terapkan\(indeks, data\)/.test(importSiswa));
assert(/SiswaUmum\.simpan\(tulis\)/.test(importSiswa));

// Harness GuruUmum: pembuktian kesetaraan data manual/impor, no-op impor ulang, migrasi ID/NIP.
let nextId = 0, writes = [];
const mockDb = { collection: name => ({ doc: id => ({ id: id || `auto-${++nextId}`, path: `${name}/${id || `auto-${nextId}`}` }) }) };
const batch = { set(ref, data, opt) { writes.push({ op: 'set', path: ref.path, data, opt }); return this; }, delete(ref) { writes.push({ op: 'delete', path: ref.path }); return this; }, commit: async () => true };
mockDb.batch = () => batch;
const firestore = () => mockDb; firestore.FieldValue = { serverTimestamp: () => 'TS' };
const ctx = { window: {}, firebase: { firestore }, ImpUmum: { normHp: v => String(v || '').replace(/\D/g, '').replace(/^62/, '0') }, Memo: { buang() {} }, console, Math: Object.create(Math) };
ctx.Math.random = () => 0.123456;
vm.createContext(ctx); vm.runInContext(guruSrc, ctx);
const G = ctx.window.GuruUmum;
const freshIndex = () => ({ perNip: new Map(), perId: new Map(), perNama: new Map(), dipakai: new Set() });
const gManual = G.terapkan(freshIndex(), { nama: 'I Made Guru', nip: '198501012010011001', hp: '081234567890' });
const gImport = G.terapkan(freshIndex(), { nama: 'I Made Guru', nip: '198501012010011001', hp: '081234567890' });
assert.strictEqual(gManual.status, 'baru'); assert.strictEqual(gImport.status, 'baru');
assert.strictEqual(gManual.tulis.ref.id, gImport.tulis.ref.id, 'guru bernip memakai ID deterministik');
assert.deepStrictEqual(JSON.parse(JSON.stringify(gManual.tulis.data)), JSON.parse(JSON.stringify(gImport.tulis.data)), 'data guru manual dan impor identik');
const gManualTanpaNip = G.terapkan(freshIndex(), { nama: 'Guru Tanpa NIP', hp: '081234567890' });
const gImportTanpaNip = G.terapkan(freshIndex(), { nama: 'Guru Tanpa NIP', hp: '081234567890' });
assert.notStrictEqual(gManualTanpaNip.tulis.ref.id, gImportTanpaNip.tulis.ref.id, 'ID guru tanpa NIP bersifat acak');
assert.deepStrictEqual(JSON.parse(JSON.stringify(gManualTanpaNip.tulis.data)), JSON.parse(JSON.stringify(gImportTanpaNip.tulis.data)), 'data guru tanpa NIP tetap identik selain ID acak');
const ix2 = freshIndex(); const first = G.terapkan(ix2, { nama: 'I Made Guru', nip: '198501012010011001', hp: '081234567890' });
assert.strictEqual(G.terapkan(ix2, { nama: 'I Made Guru', nip: '198501012010011001', hp: '081234567890' }).status, 'tetap', 'impor ulang guru tidak menghasilkan penulisan');
const ixOld = freshIndex(), oldRef = { id: 'id-acak-lama', path: 'sagu_guru/id-acak-lama' };
const old = { nama: 'Komang Guru', uid: 'uid-guru', aktif: true, email: 'komang@smp.belajar.id', username: 'komang' };
ixOld.perId.set(oldRef.id, { ref: oldRef, id: oldRef.id, d: old }); ixOld.perNama.set('komangguru', [{ ref: oldRef, id: oldRef.id, d: old }]);
const migrate = G.terapkan(ixOld, { nama: 'Komang Guru', nip: '198501012010011002', hp: '081234567890' });
assert.strictEqual(migrate.pindah, true); assert.strictEqual(migrate.tulis.hapus.id, oldRef.id);
assert.strictEqual(migrate.tulis.data.uid, 'uid-guru'); assert.strictEqual(migrate.tulis.data.aktif, true);
const ixNipLama = freshIndex(), refNipLama = { id:'198501012010011003', path:'sagu_guru/198501012010011003' };
const dataNipLama = { nama:'Guru NIP Berubah', nip:'198501012010011003', uid:'uid-nip', aktif:true };
ixNipLama.perId.set(refNipLama.id,{ref:refNipLama,id:refNipLama.id,d:dataNipLama}); ixNipLama.perNip.set(dataNipLama.nip,{ref:refNipLama,id:refNipLama.id,d:dataNipLama}); ixNipLama.perNama.set('gurunipberubah',[{ref:refNipLama,id:refNipLama.id,d:dataNipLama}]);
const gantiNip = G.terapkan(ixNipLama,{nama:'Guru NIP Berubah',nip:'198501012010011004'});
assert.strictEqual(gantiNip.gantiNip,true,'perubahan NIP terdeteksi dari nama guru yang sama');
assert(/ganti\.push/.test(importGuru) && /NIP diganti:/.test(importGuru) && /konfirmasi\("Impor data guru"/.test(importGuru), 'perubahan NIP muncul dalam konfirmasi impor');
assert(/if\(x\.hapus\)u\.guruDocId=x\.ref\.id/.test(guruSrc), 'guruDocId ikut diperbarui saat ID dipindahkan');
assert(/if\(!q\.size\)/.test(importGuru) && /if\s*\(!tulis\.length\)/.test(importSiswa), 'impor ulang yang tidak berubah berhenti tanpa commit batch');

// Harness SiswaUmum: hasil mesin data sama untuk manual/impor, impor ulang tanpa operasi tulis.
const sCtx = { window: {}, firebase: { firestore }, ImpUmum: { normHp: v => String(v || '').replace(/\D/g, '').replace(/^62/, '0') }, Memo: { buang() {} }, Rel: { kelasId: () => '', cap: (c,d) => d }, TA: () => '2026/2027', SEM: () => 'Ganjil', hariIni: () => '2026-12-18', console, rambatSiswa: async()=>0, Sinkron: { dipakai: async()=>[] } };
sCtx.window.KKIndeks = { sinkronKK() {} }; vm.createContext(sCtx); vm.runInContext(siswaSrc, sCtx);
const S = sCtx.window.SiswaUmum;
const student = { nis: '12345678', nama: 'Siswa Contoh', kelas: 'VII A', jk: 'L', agama: 'Islam', nokk: '7404010101010001', hp: '081234567890' };
const ixS1 = { petaNis: new Map(), petaKelas: new Map() }, ixS2 = { petaNis: new Map(), petaKelas: new Map() };
const sManual = S.terapkan(ixS1, student), sImport = S.terapkan(ixS2, student);
assert.strictEqual(sManual.status, 'baru'); assert.strictEqual(sImport.status, 'baru');
assert.deepStrictEqual(JSON.parse(JSON.stringify(sManual.tulis.baru)), JSON.parse(JSON.stringify(sImport.tulis.baru)), 'data siswa manual dan impor identik');
const ixSRepeat = { petaNis: new Map([['12345678', { id: '12345678', d: sManual.tulis.baru }]]), petaKelas: new Map([['VIIA', 'VII A']]) };
assert.strictEqual(S.terapkan(ixSRepeat, student).status, 'tetap', 'impor ulang siswa tidak menghasilkan penulisan');

// Profil, rambat, antrean, koreksi kelas, dan migrasi NIS: pastikan seluruh jalur terhubung ke mesin bersama.
assert(/GuruUmum\.sinkronProfil/.test(helper)); assert(/SiswaUmum\.sinkronProfil/.test(helper));
assert(/await rambatSiswa/.test(sinkron) && /prosesAntrianProfil/.test(sinkron));
assert(/SiswaUmum\.terapkan\(ix,mentah\)/.test(setting) && /SiswaUmum\.simpan\(\[h\.tulis\]\)/.test(setting), 'persetujuan kelas/No KK memakai mesin siswa umum');
assert(/SiswaUmum\.gantiNis\(x\.nis,x\.nilaiBaru\)/.test(setting));
assert(/cadangan_terakhir/.test(siswaSrc) && /for\(let i=0;i<r\.ops\.length;i\+=400\)/.test(siswaSrc));
assert(/presensi_siswa/.test(siswaSrc) && /users-wali/.test(siswaSrc) && /users-siswa/.test(siswaSrc) && /sagu_kk/.test(siswaSrc));
assert(/db\(\)\.collection\('sagu_'\+c\)\.where\('nis','==',lama\)/.test(siswaSrc) && /collection\('sagu_penugasan'\)/.test(siswaSrc), 'semua koleksi migrasi NIS memakai nama koleksi sagu_ yang benar');

// Cache: nama koleksi sagu_* dipetakan ke alias koleksi tanpa prefix oleh kait Firestore.
assert(/const nm=id=>typeof id=='string'&&id\.startsWith\(NS\)\?id\.slice\(NS\.length\):null/.test(firebaseConfig));
assert(/Memo\.tandai\(c\)/.test(firebaseConfig) && /bp\.commit/.test(firebaseConfig) && /\['set','update','delete'\]/.test(firebaseConfig));
const storage = new Map();
const cacheCtx = { window: {}, console, Date, Map, Set, Object, JSON, Promise, performance: { getEntriesByType: () => [] }, sessionStorage: { getItem:k=>storage.get(k)||null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k), get length(){return storage.size}, key:i=>[...storage.keys()][i] } };
vm.createContext(cacheCtx); vm.runInContext(cacheSrc, cacheCtx);
(async () => {
  await G.simpan([migrate.tulis]);
  assert(writes.some(x=>x.op==='delete'&&x.path==='sagu_guru/id-acak-lama'), 'dokumen guru lama dihapus setelah migrasi ID');
  assert(writes.some(x=>x.op==='set'&&x.path==='sagu_guru/198501012010011002'&&x.data.uid==='uid-guru'&&x.data.aktif===true), 'dokumen guru baru mempertahankan UID dan status aktif');
  assert(writes.some(x=>x.op==='set'&&x.path==='sagu_users/uid-guru'&&x.data.guruDocId==='198501012010011002'), 'guruDocId pada akun diperbarui');
  let guruLoads = 0, siswaLoads = 0;
  await cacheCtx.window.AdmCache.ambilTTL('guru:daftar', 60000, async()=>++guruLoads, false, { deps:['guru'], persist:false });
  cacheCtx.window.AdmCache.tandai('guru');
  await cacheCtx.window.AdmCache.ambilTTL('guru:daftar', 60000, async()=>++guruLoads, false, { deps:['guru'], persist:false });
  assert.strictEqual(guruLoads, 2, 'cache guru:daftar basi setelah koleksi guru ditandai');
  await cacheCtx.window.AdmCache.ambilTTL('siswa:k:VII A', 60000, async()=>++siswaLoads, false, { deps:['siswa'], persist:false });
  cacheCtx.window.AdmCache.tandai('siswa');
  await cacheCtx.window.AdmCache.ambilTTL('siswa:k:VII A', 60000, async()=>++siswaLoads, false, { deps:['siswa'], persist:false });
  assert.strictEqual(siswaLoads, 2, 'cache siswa:k:<kelas> basi setelah koleksi siswa ditandai');
  console.log('LULUS: kontrak manual/impor guru-siswa, impor ulang nol tulis, migrasi ID/NIP guru, konfirmasi NIP, profil, koreksi kelas, migrasi NIS, dan invalidasi cache guru/siswa.');
})().catch(e => { console.error(e); process.exitCode = 1; });
