#!/usr/bin/env node
/* Membuat folder dist/ yang siap dipublikasikan.  Pakai: node tools/bangun.js [--staging]
   1. Hanya berkas yang dipakai aplikasi yang disalin (docs/, tests/, tools/, .github/, *.md, firestore.rules, package*.json, firebase.json TIDAK ikut).
   2. Cap versi otomatis: ?v=<hash 8 huruf isi berkas> pada setiap skrip/CSS lokal di HTML. Berkas berubah -> URL berubah -> browser
      memuat yang baru; berkas sama -> URL tetap (cache awet). Hash per berkas, jadi URL sama di semua halaman (router SPA tidak memuat ganda).
   3. --staging (atau FIREBASE_CONFIG_JSON): blok `const CFG = {...}` di dist/assets/js/firebase-config.js diganti dengan konfigurasi proyek staging.
      Sumber di repo TIDAK diubah.  FIREBASE_CONFIG_JSON = {"apiKey":"...","authDomain":"...","projectId":"...",...} */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'dist');
const staging = process.argv.includes('--staging');
const TOLAK = new Set(['node_modules', '.git', '.github', 'docs', 'tests', 'tools', 'dist', 'firebase.json', '.firebaserc', 'firestore.rules', 'package.json', 'package-lock.json', '.gitignore']);
const walk = (d, o = []) => { for (const f of fs.readdirSync(d)) { if (TOLAK.has(f) || f.endsWith('.md')) continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p, o) : o.push(p); } return o; };

fs.rmSync(OUT, { recursive: true, force: true });
const files = walk(ROOT);
for (const f of files) { const t = path.join(OUT, path.relative(ROOT, f)); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(f, t); }

/* konfigurasi staging */
if (staging || process.env.FIREBASE_CONFIG_JSON) {
  if (!process.env.FIREBASE_CONFIG_JSON) { console.error('FIREBASE_CONFIG_JSON belum diisi'); process.exit(1); }
  const cfg = JSON.parse(process.env.FIREBASE_CONFIG_JSON);
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) if (!cfg[k]) { console.error('konfigurasi staging kurang: ' + k); process.exit(1); }
  const p = path.join(OUT, 'assets/js/firebase-config.js'); let t = fs.readFileSync(p, 'utf8');
  const baru = 'const CFG = ' + JSON.stringify(cfg, null, 2) + ';';
  if (!/const CFG = \{[\s\S]*?\n\};/.test(t)) { console.error('blok const CFG tidak ditemukan'); process.exit(1); }
  fs.writeFileSync(p, t.replace(/const CFG = \{[\s\S]*?\n\};/, baru));
  console.log('konfigurasi Firebase diganti ->', cfg.projectId);
}

/* CSS yang dimuat lewat JS (sidebar.js -> sidebar.css) ikut diberi cap versi; dikerjakan SEBELUM cap HTML agar hash sidebar.js sudah final */
{
  const p = path.join(OUT, 'assets/js/sidebar.js'); let t = fs.readFileSync(p, 'utf8');
  t = t.replace(/ROOT\+'assets\/css\/([\w-]+\.css)'/g, (m, f) => { const q = path.join(OUT, 'assets/css', f); return fs.existsSync(q) ? `ROOT+'assets/css/${f}?v=${crypto.createHash('sha1').update(fs.readFileSync(q)).digest('hex').slice(0, 8)}'` : m; });
  fs.writeFileSync(p, t);
}

/* cap versi */
const hash = p => crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 8);
let n = 0;
for (const h of walk(OUT).filter(f => f.endsWith('.html'))) {
  let t = fs.readFileSync(h, 'utf8');
  t = t.replace(/((?:src|href)\s*=\s*["'])([^"'?#]+\.(?:js|css))(["'])/g, (m, a, u, z) => {
    if (/^(https?:|\/\/|data:|\$\{)/.test(u) || u.includes('${')) return m;
    const f = path.resolve(path.dirname(h), u); if (!fs.existsSync(f)) return m;
    n++; return `${a}${u}?v=${hash(f)}${z}`;
  });
  fs.writeFileSync(h, t);
}
console.log(`dist/: ${walk(OUT).length} berkas, ${n} rujukan diberi cap versi`);
