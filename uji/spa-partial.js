// Uji kontrak statis SPA: layout persisten dan mutasi hanya pada area #main.
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const router=read('assets/js/sidebar.js');
const checks=[
 ['router memakai History API',/history\.pushState/.test(router)&&/popstate/.test(router)],
 ['router mempertahankan sidebar dan header',/document\.getElementById\('side'\)/.test(router)&&/document\.body\.prepend\(t\)/.test(router)&&/main\.replaceChildren/.test(router)],
 ['konten saja yang diganti',/main\.replaceChildren/.test(router)&&! /document\.body\.innerHTML/.test(router)],
 ['tidak ada fallback full reload saat navigasi gagal',!/location\.href\s*=\s*url/.test(router)&&!/gagal\?\s*kembali\s+ke\s+cara\s+lama/i.test(router)],
 ['URL aset halaman parsial dibuat absolut',/_urlAbsolutkan/.test(router)&&/new URL\(t,base\)/.test(router)],
 ['lifecycle modul lama diberi sinyal',/sagu:page-leave/.test(router)&&/sagu:route-scripts-ready/.test(router)&&/sagu:page-ready/.test(read('assets/js/auth.js'))],
 ['indikator loading berada pada area utama',/sagu-page-loading/.test(router)&&/aria-busy/.test(router)],
 ['penyimpanan data master tidak memuat ulang seluruh dokumen',!/location\.reload\(\)/.test(read('ADMIN/js/data-master.js'))],
 ['impor siswa tidak memuat ulang seluruh dokumen',!/location\.reload\(\)/.test(read('ADMIN/js/import-siswa.js'))],
 ['impor guru dan mapel tidak memuat ulang seluruh dokumen',!/location\.reload\(\)/.test(read('ADMIN/js/import-guru.js')+read('ADMIN/js/import-mapel.js'))]
];
let fail=0;for(const [n,ok] of checks){console.log((ok?'LULUS: ':'GAGAL: ')+n);if(!ok)fail++}
if(fail)process.exit(1);
console.log(`LULUS: ${checks.length} kontrak SPA partial rendering.`);
