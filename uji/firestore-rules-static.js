'use strict';
const fs = require('fs');
const path = require('path');
const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
const checks = [];
function ok(name, condition) { if (!condition) throw new Error('GAGAL: ' + name); checks.push(name); }
// Pemeriksaan struktur leksikal sederhana: kurung harus seimbang di luar komentar/string.
let clean = '', i = 0, mode = 'code';
while (i < rules.length) {
  const c = rules[i], n = rules[i + 1];
  if (mode === 'code') {
    if (c === '/' && n === '/') { mode = 'line'; i += 2; continue; }
    if (c === '/' && n === '*') { mode = 'block'; i += 2; continue; }
    if (c === "'") { mode = 'single'; i++; continue; }
    if (c === '"') { mode = 'double'; i++; continue; }
    clean += c; i++; continue;
  }
  if (mode === 'line') { if (c === '\n') { mode = 'code'; clean += '\n'; } i++; continue; }
  if (mode === 'block') { if (c === '*' && n === '/') { mode = 'code'; i += 2; } else i++; continue; }
  if (mode === 'single' || mode === 'double') {
    if (c === '\\') { i += 2; continue; }
    if ((mode === 'single' && c === "'") || (mode === 'double' && c === '"')) mode = 'code';
    i++; continue;
  }
}
ok('komentar/string/struktur dapat dipindai', mode === 'code');
const stack = [];
let balanced = true;
for (const c of clean) {
  if ('{(['.includes(c)) stack.push(c);
  else if ('})]'.includes(c)) {
    const want = ({'}':'{',')':'(',']':'['})[c];
    if (stack.pop() !== want) balanced = false;
  }
}
ok('semua kurung seimbang dan berpasangan', balanced && stack.length === 0);
for (const s of [
  "match /sagu_users/{u}", "match /sagu_guru/{id}", "match /sagu_siswa/{id}",
  "match /sagu_sinkron/{id}", "match /sagu_koreksi/{id}", "match /sagu_kk/{nokk}",
  "function koreksiMandiriAktif()", "function pemilikAtauOrtuNis(nis)",
  "function sinkronProfilSah(d)", "function koreksiSah(id,d)"
]) ok('aturan tersedia: ' + s, rules.includes(s));
ok('akun guru hanya field profil yang diizinkan', rules.includes("['nama','nip','hp','foto']"));
ok('akun siswa hanya field profil yang diizinkan', rules.includes("['nama','jk','agama','hp','foto']"));
ok('akun orang tua hanya field profil dan anak', rules.includes("['nama','hp','foto','anak']"));
ok('guru terikat uid dokumen', rules.includes("resource.data.get('uid','')==request.auth.uid"));
ok('update siswa dibatasi biodata dan izin', rules.includes("['nama','jk','agama','hp','diperbaruiPada']") && rules.includes('koreksiMandiriAktif()'));
ok('penugasan guru hanya kolom guru', rules.includes("affectedKeys().hasOnly(['guru'])"));
ok('antrean hanya admin yang baca/hapus', rules.includes('allow read,delete: if sadm();'));
ok('permintaan koreksi get/list dibatasi pemilik atau admin', rules.includes('allow get: if sadm()') && rules.includes('allow list: if sadm()'));
ok('permintaan koreksi update/delete admin', rules.includes('allow update,delete: if sadm();'));
ok('indeks KK get diizinkan dan list ditolak', rules.includes('allow get: if sok();') && rules.includes('allow list: if false;'));
ok('komentar keterbatasan anak[] tersedia', rules.includes('tidak memvalidasi seluruh struktur/semantik setiap elemen anak[]'));
console.log('LULUS ' + checks.length + ' pemeriksaan statis Firestore Rules.');
checks.forEach((x, n) => console.log((n + 1) + '. ' + x));
