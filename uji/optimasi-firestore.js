/* Uji kontrak optimasi Firestore SAGU — tidak memerlukan Firebase/jsdom. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const baca = p => fs.readFileSync(path.join(root, p), 'utf8');
const cek = (kondisi, pesan) => { if (!kondisi) throw new Error(pesan); };

const dashboard = baca('assets/js/dashboard.js');
const nilaiSiswa = baca('SISWA/js/nilai-saya.js');
const raporDigital = baca('SISWA/js/rapor-digital.js');
const tugasSiswa = baca('SISWA/js/tugas.js');
const ujianSiswa = baca('SISWA/js/ujian.js');
const tugasGuru = baca('GURU/js/tugas-online.js');
const ujianGuru = baca('GURU/js/ujian.js');
const analitik = baca('ADMIN/js/analitik.js');
const monitoring = baca('ADMIN/js/monitoring-guru.js');
const tugasKerjakan = baca('SISWA/js/tugas-kerjakan.js');
const ujianKerjakan = baca('SISWA/js/ujian-kerjakan.js');

cek(/dash:jurnal:terbaru/.test(dashboard), 'Jurnal terbaru dashboard belum memakai cache TTL.');
cek(/siswa:nilai:/.test(nilaiSiswa), 'Nilai siswa belum memakai cache berdasarkan NIS dan periode.');
cek(/rapor:digital:/.test(raporDigital), 'Rapor digital belum memakai cache per NIS.');
cek(/siswa:tugas:daftar:/.test(tugasSiswa) && /siswa:tugas:pengumpulan:/.test(tugasSiswa), 'Daftar/status tugas siswa belum memakai cache singkat.');
cek(/siswa:ujian:daftar:/.test(ujianSiswa) && /siswa:ujian:jawaban:/.test(ujianSiswa), 'Daftar/status ujian siswa belum memakai cache singkat.');
cek(/guru:tugas-online:/.test(tugasGuru), 'Daftar tugas guru belum memakai cache pusat.');
cek(/guru:ujian-online:/.test(ujianGuru), 'Daftar ujian guru belum memakai cache pusat.');
cek(/analitik:tugas-online/.test(analitik) && /analitik:ujian-online/.test(analitik), 'Sumber analitik tugas/ujian belum memakai cache TTL.');
cek(/monitoring:tugas-online/.test(monitoring) && /monitoring:presensi-guru/.test(monitoring), 'Monitoring guru belum memakai cache TTL.');
cek(/Memo\.buang\('siswa:tugas:pengumpulan'\)/.test(tugasKerjakan), 'Cache status pengumpulan tugas tidak dibuang setelah simpan.');
cek(/Memo\.buang\('siswa:ujian:jawaban'\)/.test(ujianKerjakan), 'Cache status jawaban ujian tidak dibuang setelah simpan.');
cek(/persist:false/.test(tugasSiswa) && /persist:false/.test(ujianSiswa) && /persist:false/.test(analitik), 'Cache subkoleksi jawaban siswa harus tetap di memori, bukan sessionStorage.');

const allJs = [];
(function walk(dir) { for (const x of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, x.name); if (x.isDirectory()) walk(p); else if (p.endsWith('.js')) allJs.push(p); } })(root);
const listeners = allJs.flatMap(p => { const s = fs.readFileSync(p, 'utf8'); return [...s.matchAll(/onSnapshot\s*\(/g)].map(m => `${path.relative(root,p)}:${m.index}`); });
cek(listeners.length === 0, 'Ditemukan onSnapshot; pastikan listener memiliki unsubscribe dan lifecycle.');
console.log('LULUS: kontrak cache TTL, invalidasi setelah pengumpulan, privasi cache, dan audit listener.');
