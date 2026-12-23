#!/usr/bin/env node
/* Pemeriksa otomatis SAKTI. Jalankan: npm run cek   (keluar kode 1 bila ada KESALAHAN)
   1 sintaks JS & CSS · 2 referensi HTML/CSS rusak · 3 nama global ganda antar skrip (saling menimpa / SyntaxError)
   4 ui-global.css terpasang · 5 merek lama (SAGU) & z-index liar · 6 koleksi dipakai kode tetapi belum ada di rules
   7 alamat menu sidebar (berkas ada, tidak ganda, halaman yatim) */
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), postcss = require('postcss');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const SKIP = new Set(['node_modules', '.git', 'tools', 'tests', 'docs', '.github', 'dist']);
const walk = (d, o = []) => { for (const f of fs.readdirSync(d)) { if (SKIP.has(f)) continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p, o) : o.push(p); } return o; };
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const baca = p => fs.readFileSync(p, 'utf8');
const files = walk(ROOT);
const ext = e => files.filter(f => f.endsWith(e));
const err = [], warn = [];
const E = (k, m) => err.push(`[${k}] ${m}`), W = (k, m) => warn.push(`[${k}] ${m}`);

/* 1. sintaks */
const decl = {};
for (const f of ext('.js')) {
  const src = baca(f); let ast, mod = false;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true }); }
  catch (e1) { try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); mod = true; } catch (e2) { E('sintaks', `${rel(f)}: ${e2.message}`); continue; } }
  if (mod) continue;
  const d = {};
  const nama = p => p.type === 'Identifier' ? [p.name] : p.type === 'ObjectPattern' ? p.properties.flatMap(q => nama(q.value || q.argument)) : p.type === 'ArrayPattern' ? p.elements.filter(Boolean).flatMap(nama) : p.type === 'AssignmentPattern' ? nama(p.left) : p.type === 'RestElement' ? nama(p.argument) : [];
  for (const n of ast.body) {
    if (n.type === 'VariableDeclaration') n.declarations.forEach(x => nama(x.id).forEach(nm => d[nm] = n.kind));
    else if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') d[n.id.name] = n.type === 'ClassDeclaration' ? 'class' : 'function';
  }
  decl[rel(f)] = d;
}
for (const f of ext('.css')) { try { postcss.parse(baca(f)); } catch (e) { E('sintaks', `${rel(f)}: ${e.message}`); } }

/* 2. referensi HTML */
const set = new Set(files.map(rel));
for (const h of ext('.html')) {
  for (const m of baca(h).matchAll(/(?:src|href)\s*=\s*["']([^"'#?]+)/g)) {
    const u = m[1]; if (/^(https?:|\/\/|mailto:|tel:|data:|javascript:)/.test(u) || u.includes('${')) continue;
    const p = path.posix.normalize(path.posix.join(path.posix.dirname(rel(h)), u));
    if (!set.has(p) && !set.has(p.replace(/\/$/, '/index.html'))) E('referensi', `${rel(h)} -> ${u}`);
  }
}

/* 3. nama global ganda: dalam peran yang sama, atau melibatkan assets/ (selalu dimuat bersama) */
const grp = f => /^(ADMIN|GURU|SISWA|ORANGTUA)\//.test(f) ? f.split('/')[0] : 'assets';
const by = {};
for (const [f, d] of Object.entries(decl)) for (const [n, k] of Object.entries(d)) (by[n] = by[n] || []).push([f, k]);
for (const [n, l] of Object.entries(by)) {
  if (l.length < 2) continue;
  if (l.some((a, i) => l.some((b, j) => j > i && (grp(a[0]) === grp(b[0]) || grp(a[0]) === 'assets' || grp(b[0]) === 'assets'))))
    E('global-ganda', `"${n}" dideklarasikan di ${l.map(x => x[0] + '(' + x[1] + ')').join(' | ')}`);
}

/* 4. ui-global.css */
for (const h of ext('.html')) {
  const t = baca(h);
  if (/style\.css/.test(t) && !/ui-global\.css/.test(t)) E('ui-global', `${rel(h)} tidak memuat ui-global.css`);
  if (!process.argv[2] && /ui-global\.js\?/.test(t)) E('ui-global', `${rel(h)}: ui-global.js memakai ?v= (URL beda = termuat ganda oleh router SPA)`);
}

/* 5. merek lama & z-index */
for (const f of files.filter(f => /\.(js|html|css|rules)$/.test(f))) {
  const t = baca(f), r = rel(f);
  if (/SAGU/.test(t)) E('merek', `${r} masih memuat "SAGU" (pakai SAKTI; domain @siswa.sagu.id tetap)`);
  if (/\bsagu-[a-z]/.test(t)) E('merek', `${r} masih memuat kelas/ID "sagu-*"`);
  if (!/ui-global\.(css|js)$/.test(r)) for (const m of t.matchAll(/z-index\s*:\s*(\d{5,})/g)) if (+m[1] > 19000 && +m[1] !== 20002) W('z-index', `${r}: z-index ${m[1]} > 19000 (lihat tangga lapisan di ui-global.css)`);
}

/* 6. koleksi di kode vs rules */
const ADA_RULES = fs.existsSync(path.join(ROOT, 'firestore.rules'));
const rules = ADA_RULES ? baca(path.join(ROOT, 'firestore.rules')) : '';
const PETA = JSON.parse(fs.readFileSync(path.join(__dirname, '../peta-koleksi.json'), 'utf8')).peta, BALIK = Object.fromEntries(Object.entries(PETA).map(([k, v]) => [v, k]));
const cov = new Set([...rules.matchAll(/sakti_([a-z_]+)/g)].map(m => BALIK[m[1]] || m[1]));
const pakai = {};
for (const f of files.filter(f => /\.(js|html)$/.test(f))) {
  const t = baca(f);
  for (const re of [/fs\.collection\(\s*['"`]([a-z_]+)['"`]/g, /DB\.(?:list|add|update|remove)\(\s*['"`]([a-z_]+)['"`]/g, /getDok\(\s*['"`]([a-z_]+)['"`]/g])
    for (const m of t.matchAll(re)) (pakai[m[1].replace(/^(sagu_|sakti_)/, '')] = pakai[m[1].replace(/^(sagu_|sakti_)/, '')] || new Set()).add(rel(f));
}
for (const k of ADA_RULES ? Object.keys(pakai) : []) if (!cov.has(k)) E('rules', `koleksi "${k}" dipakai di ${[...pakai[k]][0]} tetapi tidak ada aturannya di firestore.rules`);
/* 6b. sintaks ringan rules: fungsi pembantu yang dipanggil harus didefinisikan */
{
  const def = new Set([...rules.matchAll(/function\s+([A-Za-z0-9_]+)\s*\(/g)].map(m => m[1]));
  const bawaan = new Set(['get', 'exists', 'size', 'keys', 'values', 'hasAll', 'hasAny', 'hasOnly', 'diff', 'affectedKeys', 'matches', 'lower', 'upper', 'replace', 'split', 'trim', 'toString', 'join', 'concat', 'hasAll', 'path', 'debug', 'int', 'float', 'math', 'duration', 'timestamp', 'string', 'bool', 'list', 'map', 'if', 'in', 'is', 'getAfter', 'existsAfter', 'removeAll', 'toMillis', 'toUtf8', 'format', 'return']);
  const nol = rules.replace(/\/\/.*$/gm, '');
  const dipanggil = new Set([...nol.matchAll(/(?<![\.\w$])([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)].map(m => m[1]));
  for (const n of dipanggil) if (!def.has(n) && !bawaan.has(n) && !/^(databases)$/.test(n)) E('rules', `fungsi "${n}()" dipanggil di firestore.rules tetapi tidak didefinisikan`);
  for (const n of def) if (!nol.replace(new RegExp('function\\s+' + n + '\\s*\\(', 'g'), '').match(new RegExp('(?<![\\.\\w$])' + n + '\\s*\\('))) W('rules', `fungsi "${n}()" didefinisikan tetapi tidak dipakai`);
}
const kurung = { '{': 0, '(': 0 }; for (const c of rules) { if (c in kurung) kurung[c]++; if (c === '}') kurung['{']--; if (c === ')') kurung['(']--; }
if (kurung['{'] || kurung['(']) E('rules', `kurung firestore.rules tidak seimbang: ${JSON.stringify(kurung)}`);

/* 7. menu sidebar: setiap alamat menu harus ada berkasnya; halaman peran yang tidak ada di menu dilaporkan */
{
  const vm = require('vm'), sb = baca(path.join(ROOT, 'assets/js/sidebar.js'));
  const a = sb.indexOf("const A='ADMIN/'"), b = sb.indexOf('function menuUntuk');
  if (a < 0 || b < 0) E('menu', 'blok MENU tidak ditemukan di assets/js/sidebar.js');
  else {
    const m = vm.runInNewContext(sb.slice(a, b) + ';({MENU,MENU_WALI_KELAS,MENU_WALI_SISWA})');
    const dipakai = new Set(), grupPeran = { ...m.MENU, guru: [...m.MENU.guru, m.MENU_WALI_KELAS, m.MENU_WALI_SISWA] };
    for (const [peran, grup] of Object.entries(grupPeran)) {
      const tampil = new Set();
      for (const [nama, daftar] of grup) {
        if (!daftar.length) E('menu', `${peran}: kelompok "${nama}" kosong`);
        for (const [f, t] of daftar) {
          dipakai.add(f);
          if (!set.has(f)) E('menu', `${peran}: "${t}" menuju ${f} yang tidak ada`);
          if (tampil.has(f)) W('menu', `${peran}: alamat ${f} muncul dua kali dalam satu peran`);
          tampil.add(f);
        }
      }
    }
    const bebas = /\/(kerjakan|hasil|hasil-tugas|hasil-ujian)\.html$/;   // dibuka dari tautan di dalam halaman lain
    for (const f of files.map(rel).filter(f => /^(ADMIN|GURU|SISWA|ORANGTUA)\/.+\.html$/.test(f) && !dipakai.has(f) && !bebas.test(f)))
      W('menu', `halaman ${f} tidak ada di menu sidebar mana pun`);
  }
}

warn.forEach(w => console.log('PERINGATAN', w));
err.forEach(e => console.log('KESALAHAN ', e));
console.log(`\n${files.length} berkas diperiksa · ${err.length} kesalahan · ${warn.length} peringatan`);
process.exit(err.length ? 1 : 0);
