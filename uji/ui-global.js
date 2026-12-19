const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const ui = read('assets/js/ui-global.js');
const css = read('assets/css/ui-global.css');
for (const p of ['dashboard-admin.html','dashboard-guru.html','dashboard-orangtua.html','dashboard-siswa.html']) {
  const h = read(p);
  if (!h.includes('assets/css/ui-global.css') || !h.includes('assets/js/ui-global.js')) throw Error(`${p}: layanan UI global belum dipasang`);
  if (h.indexOf('assets/js/ui-global.js') > h.indexOf('assets/js/auth.js')) throw Error(`${p}: UI global harus dimuat sebelum auth`);
}
for (const api of ['confirm:', 'alert:', 'prompt:', 'withButton', 'setBusy', 'clearBusy']) if (!ui.includes(api)) throw Error(`API UI hilang: ${api}`);
for (const cls of ['sagu-modal-layer','sagu-toast','sagu-spinner','[role="switch"]']) if (!css.includes(cls)) throw Error(`Gaya global hilang: ${cls}`);
const all = [];
for (const dir of ['ADMIN','GURU','ORANGTUA','SISWA','assets']) {
  const walk = d => fs.readdirSync(path.join(root,d),{withFileTypes:true}).forEach(x=>{const q=path.join(d,x.name);if(x.isDirectory())walk(q);else if(/\.(js|html)$/.test(x.name))all.push(read(q))});
  walk(dir);
}
const code = all.join('\n');
if (/(?<![.\w])(?:alert|confirm|prompt)\s*\(/.test(code.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,''))) throw Error('Masih ada pemanggilan dialog browser bawaan');
if (!code.includes('SAGUUI.confirm')) throw Error('Dialog konfirmasi belum menggunakan SAGUUI');
console.log('LULUS: UI global dimuat pada 4 role, modal/toast/loading/toggle tersedia, dan tidak ada dialog browser bawaan pada modul aplikasi.');
